require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const { createClient } = require("@supabase/supabase-js");
const multer = require("multer");

const app = express();
const PORT = process.env.PORT || 3000;

const webpush = require("web-push");

webpush.setVapidDetails(
  process.env.VAPID_SUBJECT,
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY,
);

app.use(cors());
app.use(express.json({ limit: "50mb" }));

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

const ai = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const upload = multer({ storage: multer.memoryStorage() });

// Middleware para interceptar y validar el token de usuario
async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: "No autorizado" });

    const token = authHeader.split(" ")[1];
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user)
      return res.status(401).json({ error: "Token inválido" });

    req.user = user; // Guardamos el usuario autenticado en la petición
    next();
  } catch (err) {
    res.status(401).json({ error: "Sesión expirada o inválida" });
  }
}

function calcularDistanciaHaversine(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radio de la Tierra en km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distancia en km
}

// ==========================================
// ENDPOINTS DE INCIDENCIAS
// ==========================================

// Obtener todas las incidencias
app.get("/api/incidents", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("incidents")
      .select("*, incident_images(*)");

    if (error) return res.status(400).json({ error: error.message });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: "Error del servidor" });
  }
});

// Obtener incidencia por ID
app.get("/api/incidents/detail/:id", async (req, res) => {
  try {
    const adminKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!adminKey) {
      console.warn(
        "Alerta: SUPABASE_SERVICE_ROLE_KEY no está definida en el .env",
      );
    }

    const client = adminKey
      ? createClient(process.env.SUPABASE_URL, adminKey, {
          auth: { persistSession: false },
        })
      : supabase;

    const { data, error } = await client
      .from("incidents")
      .select(
        `
        *,
        incident_images(*),
        resolutions(
          *,
          resolution_feedback(*)
        )
      `,
      )
      .eq("id", req.params.id)
      .single();

    if (error) {
      console.error("Error de Supabase al traer el detalle:", error);
      return res.status(404).json({ error: "Incidencia no encontrada" });
    }

    // Ordenar las resoluciones de más nueva a más antigua en memoria
    if (data && Array.isArray(data.resolutions)) {
      data.resolutions.sort(
        (a, b) =>
          new Date(b.created_at || b.resolved_at) -
          new Date(a.created_at || a.resolved_at),
      );
    }

    res.json(data);
  } catch (err) {
    console.error("Error catastrófico en el servidor:", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

// Eliminar incidencia
app.delete("/api/incidents/:id", requireAuth, async (req, res) => {
  try {
    const { id } = req.params;

    // Comprobar el estado actual de la incidencia antes de borrarla
    const { data: incident, error: fetchError } = await supabase
      .from("incidents")
      .select("status, user_id")
      .eq("id", id)
      .single();

    if (fetchError || !incident) {
      return res.status(404).json({ error: "Incidencia no encontrada." });
    }

    // Verificar que el que borra sea el dueño de la incidencia
    if (incident.user_id !== req.user.id) {
      return res.status(403).json({
        error: "No tienes permiso para borrar una incidencia que no es tuya.",
      });
    }

    // Solo se permite borrar si está 'reported' o 'assigned'
    const estadosPermitidos = ["reported", "assigned"];

    if (!estadosPermitidos.includes(incident.status)) {
      return res.status(400).json({
        error: `No se puede eliminar la incidencia porque ya está en estado: ${incident.status}.`,
      });
    }

    // Borrado de incidencia si pasa la validación
    const { error: deleteError } = await supabase
      .from("incidents")
      .delete()
      .eq("id", id);

    if (deleteError) {
      return res.status(400).json({ error: deleteError.message });
    }

    return res.json({ success: true });
  } catch (err) {
    console.error("Error en el borrado de incidencia:", err);
    return res.status(500).json({ error: "Error del servidor" });
  }
});

// Crear incidencia con imagen binaria
app.post(
  "/api/incidents",
  requireAuth,
  upload.single("image"),
  async (req, res) => {
    try {
      const { title, description, category, latitude, longitude, priority } =
        req.body;
      const user = req.user;

      // Traducir priotidades
      let dbPriority = "medium";
      if (priority === "alta" || priority === "high") dbPriority = "high";
      if (priority === "baja" || priority === "low") dbPriority = "low";

      // Insertar la incidencia base en la base de datos
      const { data: incident, error: incidentError } = await supabase
        .from("incidents")
        .insert({
          user_id: user.id,
          title,
          description,
          category,
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
          status: "reported",
          priority: dbPriority,
        })
        .select()
        .single();

      if (incidentError) {
        return res.status(400).json({ error: incidentError.message });
      }

      const nuevaIncidencia = incident;

      // Subir imagen
      if (req.file) {
        const fileExt = req.file.originalname.split(".").pop();
        const fileName = `${nuevaIncidencia.id}.${fileExt}`;
        const filePath = `incidents/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("incident-images")
          .upload(filePath, req.file.buffer, {
            contentType: req.file.mimetype,
            upsert: true,
          });

        if (uploadError) {
          return res
            .status(400)
            .json({ error: "Fallo al subir archivo a Storage" });
        }

        const { data: imageData } = supabase.storage
          .from("incident-images")
          .getPublicUrl(filePath);

        const { error: imageError } = await supabase
          .from("incident_images")
          .insert({
            incident_id: nuevaIncidencia.id,
            uploaded_by: user.id,
            image_url: imageData.publicUrl,
            type: "report",
          });

        if (imageError) {
          return res
            .status(400)
            .json({ error: "Fallo al guardar referencia de imagen" });
        }
      }

      // Heurística de asignación automática
      console.log("INICIANDO ASIGNACIÓN AUTOMÁTICA");
      console.log("Categoría a buscar:", nuevaIncidencia.category);

      // Buscar técnicos activos de la misma categoría
      const { data: tecnicos, error: errTecnicos } = await supabase
        .from("technicians")
        .select("id, specialization, last_latitude, last_longitude")
        .contains("specialization", [nuevaIncidencia.category])
        .eq("is_active", true);

      if (errTecnicos)
        console.error("Error de Supabase al buscar técnicos:", errTecnicos);

      console.log("Técnicos compatibles encontrados en BD:", tecnicos);

      let mejorTecnicoId = null;
      let mejorPuntuacion = -1;

      if (tecnicos && tecnicos.length > 0) {
        console.log(`Evaluando a ${tecnicos.length} técnicos candidatos.`);

        for (const tecnico of tecnicos) {
          // Carga de trabajo actual
          const { data: asignaciones } = await supabase
            .from("incident_assignments")
            .select("incidents(priority, latitude, longitude)")
            .eq("technician_id", tecnico.id)
            .neq("status", "resolved")
            .neq("status", "closed")

          const puntosEsfuerzo = (asignaciones || []).reduce((total, asig) => {
            if (!asig.incidents) return total;
            const p = asig.incidents.priority;
            return total + (p === "high" ? 5 : p === "medium" ? 3 : 1);
          }, 0);
          const loadScore = 1 / (puntosEsfuerzo + 1);

          // Distancia geográfica (Ubicación real con fallback a última tarea)
          let distanceScore = 0;

          if (
            tecnico.last_latitude !== null &&
            tecnico.last_longitude !== null
          ) {
            // Caso 1: El técnico tiene ubicación por GPS en tiempo real
            const distancia = calcularDistanciaHaversine(
              nuevaIncidencia.latitude,
              nuevaIncidencia.longitude,
              tecnico.last_latitude,
              tecnico.last_longitude,
            );
            distanceScore = 1 / (distancia + 1);
            console.log(
              `   [GPS Real] Distancia al técnico: ${distancia.toFixed(2)} km | DistanceScore: ${distanceScore}`,
            );
          } else {
            // Caso 2: No hay GPS. Se busca la última tarea activa como fallback
            console.log(
              `Sin ubicación GPS para Técnico ${tecnico.id}. Buscando última tarea activa...`,
            );

            const { data: asignaciones } = await supabase
              .from("incident_assignments")
              .select("incidents(latitude, longitude)")
              .eq("technician_id", tecnico.id)
              .is("unassigned_at", null)
              .order("assigned_at", { ascending: false }) // Traer la más reciente primero
              .limit(1);

            if (
              asignaciones &&
              asignaciones.length > 0 &&
              asignaciones[0].incidents
            ) {
              const ultimaTarea = asignaciones[0].incidents;
              const distancia = calcularDistanciaHaversine(
                nuevaIncidencia.latitude,
                nuevaIncidencia.longitude,
                ultimaTarea.latitude,
                ultimaTarea.longitude,
              );
              distanceScore = 1 / (distancia + 1);
              console.log(
                `   [Fallback Tarea] Distancia a su última tarea: ${distancia.toFixed(2)} km | DistanceScore: ${distanceScore}`,
              );
            } else {
              // Caso 3: El técnico no tiene GPS ni tareas activas en el sistema (ej. acaba de fichar)
              distanceScore = 1;
            }
          }

          // Puntuación final
          const scoreFinal = 0.5 * loadScore + 0.5 * distanceScore;

          if (scoreFinal > mejorPuntuacion) {
            mejorPuntuacion = scoreFinal;
            mejorTecnicoId = tecnico.id;
          }
        }

        console.log(
          `Ganador de la asignación: ${mejorTecnicoId} con puntuación ${mejorPuntuacion}`,
        );

        // Si hay un técnico idóneo, se crea la asignación y se actualiza el estado
        if (mejorTecnicoId) {
          const { error: errorAsig } = await supabase
            .from("incident_assignments")
            .insert({
              incident_id: nuevaIncidencia.id,
              technician_id: mejorTecnicoId,
            });

          if (errorAsig)
            console.error("Error al insertar asignación:", errorAsig);

          const { data: incidentActualizado, error: errorUpdate } =
            await supabase
              .from("incidents")
              .update({ status: "assigned" })
              .eq("id", nuevaIncidencia.id)
              .select()
              .single();

          if (errorUpdate)
            console.error(
              "Error al actualizar estado del incidente:",
              errorUpdate,
            );

          if (incidentActualizado) {
            console.log("Incidencia asignada.");
            return res.status(201).json(incidentActualizado);
          }
        }
      } else {
        console.log(
          "No se encontraron técnicos activos con esa especialización. Se queda en reported.",
        );
      }

      // Si no hay técnicos disponibles, responde con la incidencia original en 'reported'
      res.status(201).json(nuevaIncidencia);
    } catch (err) {
      console.error(err);
      res
        .status(500)
        .json({ error: "Error del servidor al crear la incidencia" });
    }
  },
);

// Obtener incidencias del ciudadano logueado
app.get("/api/incidents/user", requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("incidents")
      .select("*")
      .eq("user_id", req.user.id);

    if (error) return res.status(400).json({ error: error.message });
    res.json(data || []);
  } catch (err) {
    res.status(500).json({ error: "Error del servidor" });
  }
});

// Obtener estadísticas del usuario logueado
app.get("/api/incidents/user/stats", requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("incidents")
      .select("status")
      .eq("user_id", req.user.id);

    if (error) return res.status(400).json({ error: error.message });

    const reported = data.length;
    const resolved = data.filter((i) => i.status === "resolved").length;
    const inProgress = data.filter((i) => i.status === "in_progress").length;
    const open = data.filter(
      (i) => i.status === "reported" || i.status === "assigned",
    ).length;

    res.json({ reported, resolved, inProgress, open });
  } catch (err) {
    res.status(500).json({ error: "Error del servidor" });
  }
});

// Obtener incidencias asignadas a un técnico logueado
app.get("/api/incidents/technician", requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("incident_assignments")
      .select("assigned_at, incidents (*, incident_images (*))")
      .eq("technician_id", req.user.id)
      .is("unassigned_at", null);

    if (error) return res.status(400).json({ error: error.message });

    const aplanado = (data || [])
      .filter((assignment) => assignment.incidents !== null)
      .map((assignment) => ({
        ...assignment.incidents,
        created_at: assignment.assigned_at,
      }));

    res.json(aplanado);
  } catch (err) {
    res.status(500).json({ error: "Error del servidor" });
  }
});

// Actualizar estado de una incidencia
app.patch(
  "/api/incidents/:id/status",
  requireAuth,
  upload.single("image"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { status, comment } = req.body;
      const user = req.user;

      // Validación para cierre
      if (status === "resolved") {
        if (!comment || !req.file) {
          return res.status(400).json({
            error:
              "Para resolver una incidencia es obligatorio un comentario técnico y una imagen de evidencia.",
          });
        }

        // Subir la imagen de la resolución al bucket 'incident-images'
        const fileExt = req.file.originalname.split(".").pop();
        const fileName = `${id}_res.${fileExt}`;
        const filePath = `resolutions/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("incident-images")
          .upload(filePath, req.file.buffer, {
            contentType: req.file.mimetype,
            upsert: true,
          });

        if (uploadError) {
          return res.status(400).json({
            error: "No se pudo almacenar la imagen de evidencia en el Storage.",
          });
        }

        // Recuperar la URL pública de la imagen
        const { data: imageData } = supabase.storage
          .from("incident-images")
          .getPublicUrl(filePath);

        // Registrar los datos técnicos en la tabla 'public.resolutions'
        const { error: resolutionError } = await supabase
          .from("resolutions")
          .insert({
            incident_id: id,
            resolved_by: user.id,
            resolution_comment: comment,
            resolution_image: imageData.publicUrl,
          });

        if (resolutionError) {
          return res.status(400).json({
            error: `Error en tabla resolutions: ${resolutionError.message}`,
          });
        }
      }

      // Datos de la incidencia (usuario y título)
      const { data: currentIncident, error: fetchError } = await supabase
        .from("incidents")
        .select("user_id, title")
        .eq("id", id)
        .single();

      if (fetchError || !currentIncident) {
        return res.status(404).json({
          error:
            "No se pudieron recuperar los datos de la incidencia para notificar.",
        });
      }

      // Actualización de estado
      const { error: updateError } = await supabase
        .from("incidents")
        .update({ status })
        .eq("id", id);

      if (updateError)
        return res.status(400).json({ error: updateError.message });

      // Textos de alerta
      let notifTitle = "";
      let notifMessage = "";

      if (status === "in_progress") {
        notifTitle = "Incidencia en curso";
        notifMessage = `Un operario técnico ha comenzado a trabajar en tu reporte: "${currentIncident.title}".`;
      } else if (status === "resolved") {
        notifTitle = "¡Incidencia Resuelta!";
        notifMessage = `El servicio técnico ha marcado como resuelta tu incidencia: "${currentIncident.title}". Por favor, revisa el resultado y los comentarios del operario.`;
      }

      // Notificaciones persistentes en la bandeja de entrada de Home
      if (notifTitle) {
        const { error: notifError } = await supabase
          .from("notifications")
          .insert({
            user_id: currentIncident.user_id,
            incident_id: id,
            title: notifTitle,
            message: notifMessage,
            status_at_creation: status,
          });

        if (notifError) {
          console.error(
            "Error al guardar la notificación en la BD:",
            notifError.message,
          );
        }

        // Disparar notificación push
        await sendPushNotification(
          currentIncident.user_id,
          notifTitle,
          notifMessage,
          id,
        );
      }

      return res.json({ success: true });
    } catch (err) {
      console.error("Error en el endpoint PATCH:", err);
      return res
        .status(500)
        .json({ error: "Error interno del servidor al actualizar estado." });
    }
  },
);

// Reabrir una incidencia y aportar feedback sobre la resolución
app.post("/api/incidents/:id/reopen", requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { resolutionId, comment } = req.body;
    const user = req.user;

    if (!resolutionId || !comment?.trim()) {
      return res.status(400).json({
        error: "El comentario y la ID de la resolución son obligatorios.",
      });
    }

    // Insertar el motivo de rechazo en la tabla de feedback
    const { error: feedbackError } = await supabase
      .from("resolution_feedback")
      .insert({
        resolution_id: resolutionId,
        user_id: user.id,
        comment: comment.trim(),
      });

    if (feedbackError) {
      console.error("Error de Supabase:", feedbackError);
      return res.status(400).json({
        error: `Error al guardar el feedback: ${feedbackError.message}`,
        details: feedbackError.details,
      });
    }

    // Devolver la incidencia al estado 'assigned'
    const { error: updateError } = await supabase
      .from("incidents")
      .update({ status: "assigned" })
      .eq("id", id);

    if (updateError) {
      return res.status(400).json({ error: updateError.message });
    }

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ error: "Error interno del servidor al reabrir la incidencia." });
  }
});

// ==========================================
// ENDPOINTS DE AUTENTICACIÓN
// ==========================================

// REGISTRO
app.post("/api/auth/signup", async (req, res) => {
  try {
    const { email, password, name } = req.body;

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name } }, // Guarda el nombre en la metadata de auth
    });

    if (error) return res.status(400).json({ error: error.message });

    res.json({ user: data.user, session: data.session });
  } catch (err) {
    res.status(500).json({ error: "Error en el servidor durante el registro" });
  }
});

// INICIO DE SESIÓN
app.post("/api/auth/signin", async (req, res) => {
  try {
    const { email, password } = req.body;

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) return res.status(400).json({ error: error.message });

    // Devolución de usuario completo y sesión (que contiene access_token)
    res.json({ user: data.user, session: data.session });
  } catch (err) {
    res.status(500).json({ error: "Error en el servidor durante el login" });
  }
});

// OBTENER USUARIO ACTUAL
app.get("/api/auth/me", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: "No autorizado" });

    const token = authHeader.split(" ")[1];

    // Get de Supabase con el token
    const {
      data: { user: authUser },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !authUser)
      return res.status(401).json({ error: "Token inválido o expirado" });

    const { data: profile, error: profileError } = await supabase
      .from("users")
      .select("name, role, notifications_enabled")
      .eq("id", authUser.id)
      .single();

    if (profileError) {
      // En caso de error de perfil se asume true por defecto
      return res.json({
        id: authUser.id,
        name: "Usuario",
        email: authUser.email,
        role: "user",
        notifications_enabled: true,
      });
    }

    return res.json({
      id: authUser.id,
      name: profile.name,
      email: authUser.email,
      role: profile.role,
      notifications_enabled: profile.notifications_enabled,
    });
  } catch (err) {
    console.error("Error en /api/auth/me:", err);
    return res.status(500).json({ error: "Error obteniendo el perfil" });
  }
});

// ENDPOINT DE ANÁLISIS GOOGLE AI
app.post("/api/analyze", async (req, res) => {
  try {
    const { base64Data, mimeType } = req.body;

    if (!base64Data || !mimeType) {
      return res.status(400).json({ error: "Faltan los datos de la imagen" });
    }

    // Configuración del modelo
    const model = ai.getGenerativeModel({
      model: "gemini-2.5-flash",
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            title: {
              type: "string",
              description:
                "Título conciso e identificativo. Máximo 50 caracteres.",
            },
            description: {
              type: "string",
              description:
                "Descripción detallada de los desperfectos. Máximo 300 caracteres.",
            },
            category: {
              type: "string",
              description:
                "Categoría estricta: iluminacion, calzada, senalizacion, zonas_verdes, mobiliario.",
            },
            priority: {
              type: "string",
              description: "Prioridad estricta: low, medium o high.",
            },
          },
          required: ["title", "description", "category", "priority"],
        },
      },
    });

    // Limpieza del string base64 por si viene con el prefijo de FileReader
    const cleanBase64 = base64Data.includes(",")
      ? base64Data.split(",")[1]
      : base64Data;

    const imagePart = {
      inlineData: {
        data: cleanBase64,
        mimeType: mimeType,
      },
    };

    const prompt = `Analiza esta imagen reportada por un ciudadano en la vía pública. 
    Genera la información necesaria cumpliendo estrictamente con los límites de caracteres de las descripciones.`;

    // Ejecición de Gemini
    const result = await model.generateContent([prompt, imagePart]);
    const responseText = result.response.text();

    // Devolución del JSON resultante de vuelta a Angular
    res.json(JSON.parse(responseText));
  } catch (error) {
    console.error("Error en el servidor:", error);
    res
      .status(500)
      .json({ error: "Error interno procesando la imagen con Gemini" });
  }
});

// Encencer el servidor
app.listen(PORT, () => {
  console.log(
    `Servidor backend corriendo con éxito en http://localhost:${PORT}`,
  );
});

// ==========================================
// ENDPOINTS PARA EL SISTEMA DE NOTIFICACIONES
// ==========================================

// OBTENER LAS NOTIFICACIONES DEL USUARIO AUTENTICADO
app.get("/api/notifications", requireAuth, async (req, res) => {
  try {
    // req.user viene inyectado por requireAuth
    const userId = req.user.id;

    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }); // Las más recientes aparecerán arriba del cajón

    if (error) {
      console.error(
        "Error al obtener notificaciones de Supabase:",
        error.message,
      );
      return res.status(400).json({ error: error.message });
    }

    res.json(data);
  } catch (err) {
    console.error("Error en el servidor GET /api/notifications:", err);
    res.status(500).json({
      error: "Error interno del servidor al cargar las notificaciones.",
    });
  }
});

// MARCAR UNA NOTIFICACIÓN CONCRETA COMO LEÍDA
app.patch("/api/notifications/:id/read", requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const { data, error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id)
      .eq("user_id", userId)
      .select();

    if (error) {
      console.error(
        "Error al actualizar notificación en Supabase:",
        error.message,
      );
      return res.status(400).json({ error: error.message });
    }

    res.json({
      success: true,
      message: "Notificación marcada como leída correctamente.",
    });
  } catch (err) {
    console.error(
      "Error en el servidor PATCH /api/notifications/:id/read:",
      err,
    );
    res.status(500).json({
      error: "Error interno del servidor al actualizar la notificación.",
    });
  }
});

// Guardar la suscripción push del navegador de un usuario
app.post("/api/push/subscribe", requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const payload = req.body;

    const newSubscription =
      typeof payload === "string" ? JSON.parse(payload) : payload;
    const newEndpoint =
      newSubscription.endpoint ||
      (newSubscription.subscription && newSubscription.subscription.endpoint);

    // Buscar posibles suscripciones del usuario
    const { data: existingSubs, error: fetchError } = await supabase
      .from("push_subscriptions")
      .select("*")
      .eq("user_id", userId);

    if (fetchError) {
      console.error("Error de Supabase:", fetchError.message);
      return res.status(500).json({ error: "Error en la base de datos" });
    }

    // Comprobar si el endpoint de la nueva suscripción ya está guardado
    const isDuplicate = existingSubs.some((row, index) => {
      const subJson =
        typeof row.subscription_json === "string"
          ? JSON.parse(row.subscription_json)
          : row.subscription_json;

      if (!subJson) return false;

      const bdEndpoint =
        subJson.endpoint ||
        (subJson.subscription && subJson.subscription.endpoint);

      return bdEndpoint === newEndpoint;
    });

    // Si ya existe, se cancela la suscripción
    if (isDuplicate) {
      console.log("El endpoint ya existe en la base de datos!");
      return res
        .status(200)
        .json({ success: true, message: "Suscripción ya existente" });
    }

    // Insertar si es nuevo
    const { error: insertError } = await supabase
      .from("push_subscriptions")
      .insert({
        user_id: userId,
        subscription_json: newSubscription,
      });

    if (insertError) {
      console.error("Error guardando suscripción:", insertError.message);
      return res
        .status(500)
        .json({ error: "No se pudo guardar la suscripción" });
    }

    console.log("Nueva suscripción push registrada con éxito.");
    return res.status(201).json({ success: true });
  } catch (err) {
    console.error("Error crítico en /api/push/subscribe:", err);
    return res.status(500).json({ error: "Error interno del servidor" });
  }
});

// Helper para enviar la notificación push
async function sendPushNotification(targetUserId, title, message, incidentId) {
  try {
    // Comprobar si el usuario quiere recibir alertas
    const { data: userProfile, error: userError } = await supabase
      .from("users")
      .select("notifications_enabled")
      .eq("id", targetUserId)
      .single();

    if (userError) {
      console.error(
        "Error consultando preferencias del usuario, se continúa por seguridad:",
        userError.message,
      );
    }

    if (userProfile && userProfile.notifications_enabled === false) {
      console.log(
        `Envío cancelado: El usuario ${targetUserId} tiene las notificaciones desactivadas.`,
      );
      return;
    }

    console.log(`Buscando suscripciones push para el usuario: ${targetUserId}`);

    // Buscar suscricpiones
    const { data: subs, error: dbError } = await supabase
      .from("push_subscriptions")
      .select("subscription_json")
      .eq("user_id", targetUserId);

    if (dbError) {
      console.error(
        "Error de Supabase al buscar suscripciones push:",
        dbError.message,
      );
      return;
    }

    if (!subs || subs.length === 0) {
      console.log(
        "El usuario no tiene ningún dispositivo registrado para notificaciones Push.",
      );
      return;
    }

    // Estructura del mensaje
    const payload = JSON.stringify({
      notification: {
        title: title,
        body: message,
        icon: "/assets/icons/icon-128x128.png",
        data: { url: `/incident/${incidentId}` },
      },
    });

    console.log(`Enviando push a ${subs.length} dispositivo(s)...`);

    // Mapear las promesas para controlarlas en bloque
    const pushPromises = subs.map((sub) => {
      const rawSubscription =
        typeof sub.subscription_json === "string"
          ? JSON.parse(sub.subscription_json)
          : sub.subscription_json;

      const finalSubscription = rawSubscription.subscription
        ? rawSubscription.subscription
        : rawSubscription;

      return webpush.sendNotification(finalSubscription, payload);
    });

    // Espera a todos los envíos
    const resultados = await Promise.allSettled(pushPromises);

    resultados.forEach((res, index) => {
      if (res.status === "fulfilled") {
        console.log(
          `[Dispositivo ${index}] Notificación push enviada con éxito.`,
        );
      } else {
        console.warn(
          `[Dispositivo ${index}] Error al entregar (puede estar expirado):`,
          res.reason.message,
        );
      }
    });
  } catch (err) {
    console.error("Error crítico e inesperado en sendPushNotification:", err);
  }
}

// ENDPOINT DE PREFERENCIAS
app.put("/api/users/preferences", requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { notifications_enabled } = req.body;

    const { error } = await supabase
      .from("users")
      .update({ notifications_enabled: notifications_enabled })
      .eq("id", userId);

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    return res.json({
      success: true,
      message: "Preferencias actualizadas con éxito",
    });
  } catch (err) {
    console.error("Error en PUT /api/users/preferences:", err);
    return res.status(500).json({ error: "Error interno del servidor" });
  }
});

// Endpoint para actualizar la ubicación en tiempo real del técnico
app.post("/api/technician/location", async (req, res) => {
  try {
    const { userId, latitude, longitude } = req.body;

    if (!latitude || !longitude) {
      return res.status(400).json({ error: "Faltan las coordenadas" });
    }

    const { data, error } = await supabase
      .from("technicians")
      .update({
        last_latitude: latitude,
        last_longitude: longitude,
      })
      .eq("id", userId);

    if (error) throw error;

    return res.status(200).json({ message: "Ubicación actualizada con éxito" });
  } catch (error) {
    console.error("Error al actualizar ubicación del técnico:", error);
    return res.status(500).json({ error: "Error interno del servidor" });
  }
});

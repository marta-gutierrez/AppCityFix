import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { IncidentService } from '../../services/incident.service';
import { Router } from '@angular/router';

type IncidentStatus = 'reported' | 'assigned' | 'in_progress' | 'resolved' | 'closed';

interface Incident {
  id: string;
  title: string;
  description?: string;
  image?: string;
  status: IncidentStatus;
  category: string;
  created_at: string;

  resolutionImage?: string;
  resolutionComment?: string;
  resolutions?: any[];
}

@Component({
  selector: 'app-incident-detail',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './incident-detail.html',
  styleUrls: ['./incident-detail.css'],
})
export class IncidentDetailComponent implements OnInit {
  constructor(
    private location: Location,
    private route: ActivatedRoute,
    private incidentService: IncidentService,
    private router: Router,
  ) {}

  incident = signal<Incident | null>(null);
  loading = signal(true);
  currentUserRole = signal<string>(localStorage.getItem('user_role') || 'user');
  isTechnician = computed(() => this.currentUserRole() === 'technician');
  reopenComment = '';
  reopenFeedback = computed(() => {
    const current = this.incident();
    if (!current) return null;
    
    console.log("=== INSPECCIÓN DE REAPERTURA ===");
    console.log("Resoluciones del objeto:", current.resolutions);
    
    if (!current.resolutions || current.resolutions.length === 0) return null;

    const latestResolution = current.resolutions[0];
    console.log("Contenido de la última resolución:", latestResolution);

    // Revisa en la consola del navegador si esta clave existe o sale 'undefined'
    const feedbacks = latestResolution.resolution_feedback; 
    console.log("Feedbacks dentro de la resolución:", feedbacks);

    if (!feedbacks || feedbacks.length === 0) return null;
    return feedbacks[feedbacks.length - 1];
  });

  getColor(status: IncidentStatus): string {
    const colors = {
      reported: '#ef4444',
      assigned: '#f59e0b',
      in_progress: '#3b82f6',
      resolved: '#10b981',
      closed: '#6b7280',
    };
    return colors[status] || '#9ca3af';
  }

  goBack() {
    this.location.back();
  }

  async reopen() {
    const comment = this.reopenComment.trim();
    const currentIncident = this.incident();

    if (!comment || !currentIncident) return;

    // Extraemos las resoluciones
    const resolutions = currentIncident.resolutions;
    
    // 👑 LA CORRECCIÓN: Como el backend ya las ordena DESC, la más reciente es SIEMPRE la posición [0]
    const latestResolution = Array.isArray(resolutions) && resolutions.length > 0
      ? resolutions[0] 
      : resolutions;

    if (!latestResolution?.id) {
      alert('No se ha podido localizar la resolución activa de esta incidencia.');
      return;
    }

    try {
      // 1. Guardamos en Base de Datos pasando la ID correcta (la posición [0])
      await this.incidentService.reopenIncident(currentIncident.id, latestResolution.id, comment);

      // 2. Si la BD responde OK, actualizamos el estado de la Signal local
      this.incident.update((current) => {
        if (current) {
          return { ...current, status: 'assigned' };
        }
        return null;
      });

      // 3. Limpieza de interfaz y recarga
      this.reopenComment = '';
      alert('La incidencia ha sido reabierta. El servicio técnico será notificado.');
      
      // Opcional: Volver a solicitar los datos para que la alerta del técnico 
      // y los componentes se refresquen visualmente con el nuevo feedback inyectado
      await this.loadIncident(currentIncident.id);

    } catch (error) {
      alert('Hubo un problema al tramitar la reapertura. Inténtelo de nuevo.');
    }
  }

  async delete() {
    const currentIncident = this.incident();

    if (!currentIncident) return;

    const confirmed = confirm('¿Eliminar incidencia? Esta acción no se puede deshacer.');

    if (!confirmed) return;

    try {
      await this.incidentService.deleteIncident(currentIncident.id);

      console.log('Incidencia eliminada');

      // Navegación al historial al borrar una incidencia
      this.router.navigate(['/history']);
    } catch (error) {
      console.error('Error al eliminar:', error);
      alert('No se pudo eliminar la incidencia');
    }
  }

  async ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    await this.loadIncident(id);
  }

  //TODO poner función que traduza las etiquetas literales de la clasificación
  async loadIncident(id: string) {
    this.loading.set(true);
    const data = await this.incidentService.getIncidentById(id);

    // 🔴 CHIVATOS DE DEPURACIÓN (AÑADE ESTO)
    console.log('1️⃣ DATOS CRUDOS RECIBIDOS DEL BACKEND:', data);
    console.log('2️⃣ ROL DETECTADO EN LOCALSTORAGE:', this.currentUserRole());
    console.log('3️⃣ ¿ES TÉCNICO SEGÚN ANGULAR?', this.isTechnician());

    if (!data) {
      console.error('Incidencia no encontrada');
      this.loading.set(false);
      return;
    }

    this.incident.set({
      ...data,
      resolutions: data.resolutions ?? [],
      image: data.incident_images?.[0]?.image_url ?? null,
      resolutionImage: data.resolutions?.[0]?.resolution_image ?? null,
      resolutionComment: data.resolutions?.[0]?.resolution_comment ?? null,
    });

    this.loading.set(false);
  }
}

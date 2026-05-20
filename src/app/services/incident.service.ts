import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root',
})
export class IncidentService {
  constructor(private supabaseService: SupabaseService) {}

  async getAllIncidents() {
    const { data, error } = await this.supabaseService.supabase
    .from('incidents')
    .select(`
      *,
      incident_images(*)
    `);

  if (error) throw error;
  return data;
}

  async getIncidentById(id: string) {

  const { data, error } =
    await this.supabaseService
      .supabase
      .from('incidents')
      .select(`
        *,
        incident_images(*),
        resolutions(*)
      `)
      .eq('id', id)
      .single();

  if (error) {
    console.error(error);
    return null;
  }

  return data;
}

  async deleteIncident(id: string) {
    const { error } = await this.supabaseService.supabase.from('incidents').delete().eq('id', id);

    if (error) {
      console.error(error);
      throw error;
    }
  }

  async createIncident(formData: any) {
    const {
      data: { user },
    } = await this.supabaseService.supabase.auth.getUser();

    if (!user) {
      throw new Error('Usuario no autenticado');
    }

    // Crear incidencia
    const { data: incident, error: incidentError } = await this.supabaseService.supabase
      .from('incidents')
      .insert({
        user_id: user.id,
        title: formData.title,
        description: formData.description,
        category: formData.category,
        latitude: formData.latitude,
        longitude: formData.longitude,
        status: 'reported',
        priority: 'medium',
      })
      .select()
      .single();

    if (incidentError) {
      throw incidentError;
    }

    // Subir imagen
    const image = formData.image;

    if (image) {
      const fileExt = image.name.split('.').pop();

      const fileName = `${incident.id}.${fileExt}`;

      const filePath = `incidents/${fileName}`;

      const { error: uploadError } = await this.supabaseService.supabase.storage
        .from('incident-images')
        .upload(filePath, image, {
          upsert: true,
        });

      if (uploadError) {
        throw uploadError;
      }

      // Obtener URL pública
      const { data: imageData } = this.supabaseService.supabase.storage
        .from('incident-images')
        .getPublicUrl(filePath);

      // Guardar referencia en BD
      const { error: imageError } = await this.supabaseService.supabase
        .from('incident_images')
        .insert({
          incident_id: incident.id,
          uploaded_by: user.id,
          image_url: imageData.publicUrl,
          type: 'report',
        });

      if (imageError) {
        throw imageError;
      }
    }
  }

  async getUserIncidents() {
    const {
      data: { user },
    } = await this.supabaseService.supabase.auth.getUser();

    console.log('USER:', user);

    if (!user) {
      console.log('NO USER');
      return [];
    }

    const { data, error } = await this.supabaseService.supabase
      .from('incidents')
      .select('*')
      .eq('user_id', user.id);

    console.log('SUPABASE DATA:', data);
    console.log('SUPABASE ERROR:', error);

    if (error) {
      console.error(error);
      return [];
    }

    return data ?? [];
  }

  async getUserStats() {
    const {
      data: { user },
    } = await this.supabaseService.supabase.auth.getUser();

    if (!user) return null;

    const { data, error } = await this.supabaseService.supabase
      .from('incidents')
      .select('status')
      .eq('user_id', user.id);

    if (error) {
      console.error(error);
      return null;
    }

    const reported = data.length;

    const resolved = data.filter((i) => i.status === 'resolved').length;

    const inProgress = data.filter((i) => i.status === 'in_progress').length;

    const open = data.filter((i) => i.status === 'reported' || i.status === 'assigned').length;

    return {
      reported,
      resolved,
      inProgress,
      open,
    };
  }
}

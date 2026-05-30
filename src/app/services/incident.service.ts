import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface IncidentAnalytics {
  latitude: number;
  longitude: number;
  status: string;
  priority: 'high' | 'medium' | 'low'; // Ponderación de calor
}

@Injectable({
  providedIn: 'root',
})
export class IncidentService {
  private apiUrl = 'http://localhost:3000/api/incidents';

  constructor(private http: HttpClient) {}

  // Helper privado para construir las cabeceras con el token guardado en el login
  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('sb_token');
    return new HttpHeaders().set('Authorization', `Bearer ${token || ''}`);
  }

  async getAllIncidents(): Promise<any[]> {
    const response$ = this.http.get<any[]>(this.apiUrl);
    return await firstValueFrom(response$);
  }

  async getIncidentById(id: string): Promise<any> {
    try {
      const response$ = this.http.get<any>(`${this.apiUrl}/detail/${id}`);
      return await firstValueFrom(response$);
    } catch (error) {
      console.error(error);
      return null;
    }
  }

  async deleteIncident(id: string): Promise<void> {
    const headers = this.getAuthHeaders();
    const response$ = this.http.delete<void>(`${this.apiUrl}/${id}`, { headers });
    await firstValueFrom(response$);
  }

  async createIncident(formData: any): Promise<any> {
    const headers = this.getAuthHeaders();
    
    // Al llevar una imagen de tipo binario (File), construimos un objeto multipart FormData
    const body = new FormData();
    body.append('title', formData.title);
    body.append('description', formData.description);
    body.append('category', formData.category);
    body.append('latitude', formData.latitude.toString());
    body.append('longitude', formData.longitude.toString());
    body.append('priority', formData.priority || 'media');
    
    if (formData.image) {
      body.append('image', formData.image, formData.image.name);
    }

    const response$ = this.http.post<any>(this.apiUrl, body, { headers });
    return await firstValueFrom(response$);
  }

  async getUserIncidents(): Promise<any[]> {
    const headers = this.getAuthHeaders();
    try {
      const response$ = this.http.get<any[]>(`${this.apiUrl}/user`, { headers });
      return await firstValueFrom(response$);
    } catch (error) {
      console.error(error);
      return [];
    }
  }

  async getUserStats(): Promise<any> {
    const headers = this.getAuthHeaders();
    try {
      const response$ = this.http.get<any>(`${this.apiUrl}/user/stats`, { headers });
      return await firstValueFrom(response$);
    } catch (error) {
      console.error(error);
      return null;
    }
  }

  async getTechnicianIncidents(): Promise<any[]> {
    const headers = this.getAuthHeaders();
    try {
      const response$ = this.http.get<any[]>(`${this.apiUrl}/technician`, { headers });
      return await firstValueFrom(response$);
    } catch (error) {
      console.error(error);
      throw error;
    }
  }
  
  async updateIncidentStatus(
    incidentId: string, 
    newStatus: string, 
    resolutionData?: { comment: string; file: File }
  ): Promise<void> {
    const headers = this.getAuthHeaders();
    
    try {
      let body: any;

      // Si el estado es resuelto y viene la evidencia, construimos un contenedor Multipart FormData
      if (newStatus === 'resolved' && resolutionData) {
        body = new FormData();
        body.append('status', newStatus);
        body.append('comment', resolutionData.comment);
        // Adjuntamos el archivo binario capturado por la cámara/galería del operario
        body.append('image', resolutionData.file, resolutionData.file.name);
      } else {
        // Para transiciones rápidas sin adjuntos (ej: 'in_progress'), mandamos un objeto JSON normal
        body = { status: newStatus };
      }

      const response$ = this.http.patch<void>(
        `${this.apiUrl}/${incidentId}/status`, 
        body, 
        { headers }
      );
      
      await firstValueFrom(response$);
    } catch (error) {
      console.error('Error al actualizar el estado de la incidencia:', error);
      throw error;
    }
  }
  
  async getAllIncidentsForAnalytics(): Promise<IncidentAnalytics[]> {
    return firstValueFrom(this.http.get<IncidentAnalytics[]>(this.apiUrl));
  }

  async reopenIncident(incidentId: string, resolutionId: string, comment: string): Promise<void> {
    const headers = this.getAuthHeaders();
    try {
      const response$ = this.http.post<void>(
        `${this.apiUrl}/${incidentId}/reopen`,
        { resolutionId, comment },
        { headers }
      );
      await firstValueFrom(response$);
    } catch (error) {
      console.error('Error en el servicio al reabrir incidencia:', error);
      throw error;
    }
  }
}
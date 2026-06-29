import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private apiUrl = 'http://localhost:3000/api/notifications';
  //private apiUrl = 'https://laxative-subtitle-ignition.ngrok-free.dev/api/notifications';

  constructor(private http: HttpClient) {}

  private getHeaders() {
    const token = localStorage.getItem('sb_token');
    return new HttpHeaders().set('Authorization', `Bearer ${token}`);
  }

  async getMyNotifications(): Promise<any[]> {
    try {
      return await firstValueFrom(this.http.get<any[]>(this.apiUrl, { headers: this.getHeaders() })) || [];
    } catch {
      return [];
    }
  }

  async markAsRead(id: string): Promise<void> {
  try {
    await firstValueFrom(this.http.patch(`${this.apiUrl}/${id}/read`, {}, { headers: this.getHeaders() }));
  } catch (e) {
    console.error('Error en servicio frontend:', e);
  }
}
}
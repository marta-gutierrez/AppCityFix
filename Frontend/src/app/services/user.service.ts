import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { firstValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private apiUrl = 'http://localhost:3000/api/users';
  //private apiUrl = 'https://laxative-subtitle-ignition.ngrok-free.dev/api/users';

  constructor(
    private http: HttpClient,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  // Helper para recuperar el token del navegador de forma segura con SSR
  private getAuthHeaders(): HttpHeaders {
    if (!isPlatformBrowser(this.platformId)) {
      return new HttpHeaders();
    }
    const token = localStorage.getItem('sb_token');
    return new HttpHeaders().set('Authorization', `Bearer ${token || ''}`);
  }

  async updateNotificationSettings(enabled: boolean): Promise<any> {
    const headers = this.getAuthHeaders();
    
    const response$ = this.http.put<any>(
      `${this.apiUrl}/preferences`, 
      { notifications_enabled: enabled }, 
      { headers }
    );
    
    return await firstValueFrom(response$);
  }
}
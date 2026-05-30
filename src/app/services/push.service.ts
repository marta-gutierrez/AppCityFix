import { Injectable } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PushService {
  // Pon aquí la CLAVE PÚBLICA que generó tu backend en el .env
  private readonly VAPID_PUBLIC_KEY = "BI5vNVedbG6Ijk5oBiK6m-eOcmr3aSEQ-8d_ovcBnZ5XjRnWK7fDBfFU38y0rdw9XOgTIewS-lxFZqAlwMrP0uw"; 

  constructor(private swPush: SwPush, private http: HttpClient) {}

  async requestSubscription() {
    // Si el navegador no soporta Service Workers, salimos
    if (!this.swPush.isEnabled) return;

    try {
      // 1. El navegador solicita permiso en pantalla y genera la suscripción cifrada
      const subscription = await this.swPush.requestSubscription({
        serverPublicKey: this.VAPID_PUBLIC_KEY
      });

      // 2. Enviamos esa suscripción a nuestro backend Express
      const token = localStorage.getItem('sb_token');
      const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);

      await firstValueFrom(
        this.http.post('http://localhost:3000/api/push/subscribe', { subscription }, { headers })
      );
      
      console.log('🚀 Suscripción Push registrada con éxito en el servidor.');
    } catch (err) {
      console.error('El usuario denegó el permiso o hubo un error:', err);
    }
  }
}
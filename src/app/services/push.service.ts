import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PushService {
  private readonly VAPID_PUBLIC_KEY =
    'BI5vNVedbG6Ijk5oBiK6m-eOcmr3aSEQ-8d_ovcBnZ5XjRnWK7fDBfFU38y0rdw9XOgTIewS-lxFZqAlwMrP0uw';

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private http: HttpClient,
  ) {}

  async requestSubscription() {
    if (!isPlatformBrowser(this.platformId)) return;

    try {
      // Solicitar permisos al usuario
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        console.warn('Permiso de notificaciones denegado por el usuario.');
        return;
      }

      const registration = await navigator.serviceWorker.ready;

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.urlBase64ToUint8Array(this.VAPID_PUBLIC_KEY)
          .buffer as ArrayBuffer,
      });

      let token = localStorage.getItem('sb_token');

      if (!token) {
        const supabaseKey = Object.keys(localStorage).find(
          (key) => key.startsWith('sb-') && key.endsWith('-auth-token'),
        );
        if (supabaseKey) {
          const rawSession = localStorage.getItem(supabaseKey);
          if (rawSession) {
            const session = JSON.parse(rawSession);
            token = session?.access_token || null;
          }
        }
      }

      if (!token) {
        console.error(
          'No se encontró ningún token de autenticación activo en el almacenamiento.',
        );
        return;
      }

      const headers = new HttpHeaders().set('Authorization', `Bearer ${token}`);

      await firstValueFrom(
        this.http.post('http://localhost:3000/api/push/subscribe', subscription, { headers }),
        //this.http.post('https://laxative-subtitle-ignition.ngrok-free.devngrok http 4200/api/push/subscribe', subscription, { headers }),
      );

      console.log('Suscripción Push nativa registrada con éxito en el servidor.');
    } catch (err) {
      console.error('Error en el proceso de suscripción push nativa:', err);
    }
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }
}

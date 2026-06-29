import { Component, OnInit, signal, Inject, PLATFORM_ID } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App implements OnInit {
  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private router: Router
  ) {}

  protected readonly title = signal('AppCityFix');

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {

      if ('serviceWorker' in navigator && 'PushManager' in window) {
        
        navigator.serviceWorker.register('ngsw-worker.js')
          .then((registration) => {
            console.log('Service Worker activo en scope:', registration.scope);

            navigator.serviceWorker.addEventListener('message', (event) => {
              if (event.data && event.data.type === 'NOTIFICATION_CLICK') {
                const targetUrl = event.data.url;
                if (targetUrl) {
                  this.router.navigateByUrl(targetUrl);
                }
              }
            });

          })
          .catch((err) => {
            console.error('Error al registrar el Service Worker nativo:', err);
          });

      } else {
        console.warn('Las notificaciones Push no están soportadas en este navegador.');
      }
    } else {
      console.log('Ejecutándose en el Servidor');
    }
  }
}
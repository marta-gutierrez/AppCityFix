import { Component, OnInit, signal, Inject, Injector, PLATFORM_ID } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { SwPush } from '@angular/service-worker';
import { isPlatformBrowser } from '@angular/common';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrls: ['./app.css'],
})
export class App implements OnInit {
  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private injector: Injector,
    private router: Router,
  ) {}
  protected readonly title = signal('AppCityFix');
  ngOnInit() {
    // 1. 🔒 Verificación estricta de entorno de navegador
    if (isPlatformBrowser(this.platformId)) {
      console.log('Navegador detectado de forma segura en el cliente.');

      // 2. 🌐 Verificamos si el navegador real soporta Service Workers físicamente
      if ('serviceWorker' in navigator) {
        
        // Registramos el archivo nativo de Angular usando la API estándar de JavaScript
        navigator.serviceWorker.register('ngsw-worker.js')
          .then((registration) => {
            console.log('✅ Service Worker registrado manualmente en el navegador:', registration.scope);

            // 3. 🚀 Una vez que el navegador tiene el Worker activo, instanciamos SwPush de forma segura
            try {
              const swPush = this.injector.get(SwPush);

              if (swPush && swPush.isEnabled) {
                console.log('🔔 SwPush inicializado dinámicamente con éxito.');

                // Escuchamos los clics en las notificaciones push del sistema operativo
                swPush.notificationClicks.subscribe(({ notification }) => {
                  const targetUrl = notification.data?.url;
                  if (targetUrl) {
                    this.router.navigateByUrl(targetUrl);
                  }
                });
              }
            } catch (pushError) {
              console.warn('El inyector no pudo inicializar SwPush todavía (puede requerir recarga):', pushError);
            }
          })
          .catch((err) => {
            console.error('❌ Error al registrar el Service Worker nativo:', err);
          });

      } else {
        console.warn('Este navegador es antiguo o está en modo incógnito estricto y no soporta Service Workers.');
      }

    } else {
      // Consola de tu terminal Node
      console.log('Ejecutándose en el Servidor (SSR): Ignorando lógicas de SwPush');
    }
  }
}

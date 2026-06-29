import {
  Component,
  OnInit,
  AfterViewInit,
  inject,
  PLATFORM_ID,
  Inject,
  ViewChild,
  ElementRef,
  OnDestroy,
  signal,
  computed,
} from '@angular/core';

import { Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';
import gsap from 'gsap';
import { IncidentService } from '../../services/incident.service';
import { CommonModule, Location } from '@angular/common';
import { NotificationService } from '../../services/notification.service';
import { PushService } from '../../services/push.service';
import { AuthService } from '../../services/auth.service';

type IncidentStatus = 'reported' | 'assigned' | 'in_progress' | 'resolved';

interface Incident {
  id: string;
  latitude: number;
  longitude: number;
  status: IncidentStatus;
  title?: string;
  imageUrl?: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './home.html',
  styleUrls: ['./home.css'],
})
export class HomeComponent implements OnInit, AfterViewInit, OnDestroy {
  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private incidentService: IncidentService,
    private notificationService: NotificationService,
    private router: Router,
    private pushService: PushService,
    private authService: AuthService,
  ) {}

  @ViewChild('sheet') sheet!: ElementRef;

  drawerOpen = false;
  bottomOpen = false;

  private resizeObserver?: ResizeObserver;
  private destroyed = false;

  incidents = signal<Incident[]>([]);
  loading = signal(true);

  map: any;
  markerLayer: any; // Para agrupar y limpiar marcadores
  L: any; // Referencia a Leaflet

  tutorialNotifications = [
    {
      id: 't1',
      title: '¡Bienvenido a la CityFix!',
      message: 'Usa el botón "+" inferior para reportar desperfectos en tu ciudad.',
      is_read: true,
      type: 'tutorial',
    },
    {
      id: 't2',
      title: 'Sube una foto',
      message: 'Aportar una imagen ayuda a los operarios a identificar el problema más rápido.',
      is_read: true,
      type: 'tutorial',
    },
    {
      id: 't3',
      title: 'Controla el progreso',
      message: 'En este panel verás las alertas cuando un técnico asuma o resuelva tu reporte.',
      is_read: true,
      type: 'tutorial',
    },
  ];

  // Señal para las notificaciones reales de la base de datos
  dbNotifications = signal<any[]>([]);

  // Combinar notificaciones reales con tutorial
  allNotifications = computed(() => {
    return [...this.dbNotifications(), ...this.tutorialNotifications];
  });

  // Contador para globo rojo
  unreadCount = computed(() => this.dbNotifications().filter((n) => !n.is_read).length);

  async ngAfterViewInit() {
    if (!isPlatformBrowser(this.platformId)) return;

    this.L = await import('leaflet');

    const coords = await this.getUserLocation();

    this.initMap(coords);

    await this.loadIncidents();
  }

  async ngOnInit() {

    try {
      const supabaseInstance = this.authService.getSupabaseInstance();
      const sessionResult = await supabaseInstance.auth.getSession();

      const session = sessionResult?.data?.session;
      let token = session?.access_token;

      if (!token) {
        const tokenManual = localStorage.getItem('sb_token');
        token = tokenManual !== null ? tokenManual : undefined;

      }

      if (token) {
        localStorage.setItem('sb_token', token);

        if (isPlatformBrowser(this.platformId)) {
          await this.inicializarNotificacionesPush();
        }

        const dbUser = await this.authService.getCurrentUser();
        if (dbUser) {
          localStorage.setItem('user_role', dbUser.role || 'user');
          await this.loadNotifications();
        }
      }
    } catch (error) {
      console.error('Error en ngOnInit:', error);
    }
  }

  private async inicializarNotificacionesPush() {
    try {
      console.log('Solicitando registro de suscripción Push');
      await this.pushService.requestSubscription();
    } catch (error) {
      console.error('Error al intentar suscribir desde Home:', error);
    }
  }

  async loadNotifications() {
    const list = await this.notificationService.getMyNotifications();
    this.dbNotifications.set(list);
  }

  // Marcar como leída y saltar al detalle
  async handleNotificationClick(notification: any) {
    // Si es del tutorial no hace nada
    if (notification.type === 'tutorial') return;

    // Marcar como leída en BD
    if (!notification.is_read) {
      await this.notificationService.markAsRead(notification.id);

      this.dbNotifications.update((list) =>
        list.map((n) => (n.id === notification.id ? { ...n, is_read: true } : n)),
      );
    }

    this.router.navigate(['/incident', notification.incident_id]);
  }

  ngOnDestroy() {
    if (this.map) {
      this.map.remove();
    }
  }

  private async getUserLocation(): Promise<[number, number]> {
    // Ubicación por defecto por si el usuario rechaza GPS
    const defaultCoords: [number, number] = [41.3851, 2.1734];

    if (!navigator.geolocation) return defaultCoords;

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve([pos.coords.latitude, pos.coords.longitude]),
        () => resolve(defaultCoords),
        { enableHighAccuracy: true },
      );
    });
  }

  private initMap(coords: [number, number]) {
    this.map = this.L.map('map', {
      zoomControl: false,
    }).setView(coords, 15);

    this.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
    }).addTo(this.map);

    //this.L.control.zoom({ position: 'topright' }).addTo(this.map);

    // Creación de capa vacía para los marcadores
    this.markerLayer = this.L.layerGroup().addTo(this.map);

    this.map.invalidateSize();
    gsap.set(this.sheet.nativeElement, { y: 220 });
  }

  async loadIncidents() {
    this.loading.set(true);
    try {
      const data = await this.incidentService.getAllIncidents();
      this.incidents.set(data);
      this.renderMarkers();
    } catch (error) {
      console.error('Error cargando mapa:', error);
    } finally {
      this.loading.set(false);
    }
  }

  private renderMarkers() {
    if (!this.map || !this.L) return;
    this.markerLayer.clearLayers();

    this.incidents().forEach((incident: any) => {
      const lat = incident.latitude;
      const lng = incident.longitude;

      if (lat !== undefined && lng !== undefined) {
        const marker = this.L.circleMarker([lat, lng], {
          radius: 12,
          color: '#fff',
          weight: 3,
          fillColor: this.getColor(incident.status),
          fillOpacity: 1,
        });

        // Preview de la imagen en el marcador
        const imageUrl = incident.incident_images?.[0]?.image_url;

        const imageHtml = imageUrl
          ? `<div class="popup-img-container">
             <img src="${imageUrl}" class="popup-img">
           </div>`
          : `<div class="popup-img-placeholder">Sin imagen</div>`;

        marker.bindPopup(
          `
  <div class="custom-popup">
    ${imageHtml}
    <div class="popup-info">
      <strong>${incident.title || 'Incidencia'}</strong>
      <p style="margin: 4px 0;">
        Estado: ${this.translateStatus(incident.status)}
      </p>
    </div>
  </div>
`,
          {
            minWidth: 150,
            maxWidth: 160,
          },
        );

        this.markerLayer.addLayer(marker);
      }
    });
  }

  translateStatus(status: string): string {
    const map: any = {
      reported: 'Reportada',
      assigned: 'Asignada',
      in_progress: 'En curso',
      resolved: 'Resuelta',
    };
    return map[status] || status;
  }

  private waitForElementSize(el: HTMLElement): Promise<void> {
    return new Promise((resolve) => {
      const check = () => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          resolve();
        } else {
          requestAnimationFrame(check);
        }
      };
      check();
    });
  }

  toggleDrawer() {
    this.drawerOpen = !this.drawerOpen;

    // El mapa se adapta automáticamente por ResizeObserver
  }

  openSheet() {
    gsap.to(this.sheet.nativeElement, {
      y: 0,
      duration: 0.4,
      ease: 'power3.out',
    });

    this.bottomOpen = true;
  }

  closeSheet() {
    gsap.to(this.sheet.nativeElement, {
      y: 220,
      duration: 0.4,
      ease: 'power3.inOut',
    });

    this.bottomOpen = false;
  }

  getColor(status: IncidentStatus): string {
    const colors = {
      reported: '#ef4444',
      assigned: '#f59e0b',
      in_progress: '#3b82f6',
      resolved: '#10b981',
    };
    return colors[status] || '#9ca3af';
  }

  goToNewIncident() {
    this.router.navigate(['/new-incident']);
  }

  goToHistory() {
    this.router.navigate(['/history']);
  }

  goToProfile() {
    this.router.navigate(['/profile']);
  }
}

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
import { TechNavComponent } from '../tech-nav/tech-nav';
import { IncidentService } from '../../services/incident.service';
import { CommonModule, Location } from '@angular/common';
import { AuthService } from '../../services/auth.service';

type IncidentPriority = 'low' | 'medium' | 'high';
type IncidentStatus = 'reported' | 'assigned' | 'in_progress' | 'resolved';

interface Incident {
  id: string;
  latitude: number;
  longitude: number;
  status: IncidentStatus;
  priority?: IncidentPriority;
  title?: string;
  imageUrl?: string;
  incident_images?: { image_url: string }[];
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, TechNavComponent],
  templateUrl: './tech-map.html',
  styleUrls: ['./tech-map.css'],
})
export class TechMapComponent implements OnInit, AfterViewInit, OnDestroy {
  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private incidentService: IncidentService,
    private router: Router,
    private authService: AuthService,
  ) {}

  @ViewChild('sheet') sheet!: ElementRef;

  private resizeObserver?: ResizeObserver;
  private destroyed = false;

  incidents = signal<Incident[]>([]);
  loading = signal(true);

  map: any;
  markerLayer: any; // Para agrupar y limpiar marcadores
  L: any; // Referencia a Leaflet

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

        console.log(
          'Sin sesión directa en Supabase. Recuperando sb_token manual:',
          token ? 'ENCONTRADO ' : 'VACÍO',
        );
      }
    } catch (error) {
      console.error('Error dentro de ngOnInit:', error);
    }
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
  }

  async loadIncidents() {
    this.loading.set(true);
    try {
      const rawData = await this.incidentService.getTechnicianIncidents();

      const flattenedData = rawData.map((item: any) => {
        if (item.incidents) {
          return {
            id: item.incident_id || item.incidents.id,
            latitude: item.incidents.latitude,
            longitude: item.incidents.longitude,
            status: item.incidents.status,
            priority: item.incidents.priority,
            title: item.incidents.title,
            incident_images: item.incidents.incident_images,
          };
        }
        // Si ya venía plano, lo dejamos tal cual
        return item;
      });

      this.incidents.set(flattenedData);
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

        const imageUrl = incident.incident_images?.[0]?.image_url;
        const imageHtml = imageUrl
          ? `<div class="popup-img-container"><img src="${imageUrl}" class="popup-img"></div>`
          : `<div class="popup-img-placeholder">Sin imagen</div>`;

        // Modificado para mostrar Prioridad en vez de Estado
        marker.bindPopup(
          `
          <div class="custom-popup">
            ${imageHtml}
            <div class="popup-info">
              <strong>${incident.title || 'Incidencia Asignada'}</strong>
              <p style="margin: 4px 0;">
                Prioridad: <strong>${this.translatePriority(incident.priority || 'medium')}</strong>
              </p>
            </div>
          </div>
          `,
          { minWidth: 150, perceives: 160 },
        );

        this.markerLayer.addLayer(marker);
      }
    });
  }

  // Método auxiliar para traducir la prioridad en la vista
  translatePriority(priority: string): string {
    const map: any = {
      low: 'Baja',
      medium: 'Media',
      high: 'Alta',
    };
    return map[priority] || priority;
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

  getColor(status: IncidentStatus): string {
    const colors = {
      reported: '#ef4444',
      assigned: '#f59e0b',
      in_progress: '#3b82f6',
      resolved: '#10b981',
    };
    return colors[status] || '#9ca3af';
  }
}

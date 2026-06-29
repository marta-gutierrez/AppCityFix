import { Component, AfterViewInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { IncidentService } from '../../services/incident.service';
import { TechNavComponent } from '../tech-nav/tech-nav';

@Component({
  selector: 'app-analytics-heatmap',
  standalone: true,
  imports: [CommonModule, TechNavComponent],
  templateUrl: './analytics-heatmap.html',
  styleUrls: ['./analytics-heatmap.css'],
})
export class AnalyticsHeatmapComponent implements AfterViewInit, OnDestroy {
  private map!: any;
  private heatLayer: any;
  private isBrowser: boolean;
  private L: any;

  constructor(
    private incidentService: IncidentService,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  async ngAfterViewInit(): Promise<void> {
    if (!this.isBrowser) return;

    try {
      const leafletModule = await import('leaflet');
      this.L = leafletModule.default || leafletModule;
      
      (window as any).L = this.L;

      await import('leaflet.heat');

      setTimeout(() => {
        this.initMapAndLoadData();
      }, 100);

    } catch (error) {
      console.error('Error cargando las librerías de Leaflet:', error);
    }
  }

  private initMapAndLoadData(): void {
    const L = this.L;

    if (!L || !L.heatLayer) {
      console.error('Las librerías de Leaflet o Leaflet.heat no se cargaron correctamente.');
      return;
    }

    // Si ya existe una instancia del mapa se destruye
    if (this.map) {
      try {
        this.map.remove();
      } catch (e) {
        console.warn('Error limpiando instancia previa del mapa:', e);
      }
      this.map = null;
    }

    const mapContainer = document.getElementById('heatmap-container');
    if (!mapContainer || mapContainer.clientWidth === 0) {
      setTimeout(() => this.initMapAndLoadData(), 100);
      return;
    }

    this.map = L.map('heatmap-container', {
      center: [40.4167, -3.7037],
      zoom: 13,
      zoomControl: false,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
    }).addTo(this.map);

    this.map.invalidateSize();

    this.renderHeatmap(L);

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const userLat = position.coords.latitude;
          const userLng = position.coords.longitude;

          if (this.map) {
            this.map.invalidateSize();
            this.map.setView([userLat, userLng], 13);
          }
        },
        (error) => {
          console.warn('Ubicación denegada o timeout.');
        },
        {
          enableHighAccuracy: true,
          timeout: 4000,
          maximumAge: 60000,
        },
      );
    }
  }

  private async renderHeatmap(L: any): Promise<void> {
    try {
      const incidents = await this.incidentService.getAllIncidentsForAnalytics();
      const mapContainer = document.getElementById('heatmap-container');

      if (!mapContainer || mapContainer.clientWidth === 0 || mapContainer.clientHeight === 0) {
        console.warn('Esperando a que el contenedor del mapa tenga dimensiones válidas.');
        return;
      }

      if (!incidents || incidents.length === 0) {
        return;
      }

      const heatPoints = [];

      for (let i = 0; i < incidents.length; i++) {
        const inc = incidents[i];
        const lat = Number(inc.latitude);
        const lng = Number(inc.longitude);

        if (isNaN(lat) || isNaN(lng) || lat === 0 || lng === 0) {
          continue;
        }

        let intensity = 0.4;
        if (inc.priority === 'high') intensity = 1.0;
        else if (inc.priority === 'medium') intensity = 0.7;

        heatPoints.push([lat, lng, intensity]);
      }

      if (this.heatLayer) {
        this.map.removeLayer(this.heatLayer);
      }

      this.heatLayer = L.heatLayer(heatPoints, {
        radius: 25,
        blur: 15,
        maxZoom: 15,
        gradient: {
          0.4: 'blue',
          0.6: 'cyan',
          0.7: 'lime',
          0.8: 'yellow',
          1.0: 'red',
        },
      }).addTo(this.map);
    } catch (error) {
      console.error('Error en el renderizado:', error);
    }
  }

  ngOnDestroy(): void {
    if (this.isBrowser && this.map) {
      this.map.remove();
    }
  }
}
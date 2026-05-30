import { Component, OnInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { IncidentService, IncidentAnalytics } from '../../services/incident.service';
import { TechNavComponent } from '../tech-nav/tech-nav';

@Component({
  selector: 'app-analytics-heatmap',
  standalone: true,
  imports: [CommonModule, TechNavComponent],
  templateUrl: './analytics-heatmap.html',
  styleUrls: ['./analytics-heatmap.css'],
})
export class AnalyticsHeatmapComponent implements OnInit, OnDestroy {
  private map!: any;
  private heatLayer: any;
  private isBrowser: boolean;

  constructor(
    private incidentService: IncidentService,
    @Inject(PLATFORM_ID) private platformId: Object,
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  ngOnInit(): void {
    // Inicializamos solo si estamos en el cliente (evita errores en el SSR)
    if (this.isBrowser) {
      this.initMapAndLoadData();
    }
  }

  private initMapAndLoadData(): void {
    // Accedemos a la instancia de Leaflet cargada globalmente en la ventana
    const L = (window as any).L;

    if (!L || !L.heatLayer) {
      console.error('❌ Las librerías de Leaflet o Leaflet.heat no se cargaron correctamente en la ventana global.');
      return;
    }

    // Inicializamos el mapa con la configuración base
    this.map = L.map('heatmap-container', {
      zoom: 13,
      zoomControl: false,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
    }).addTo(this.map);

    // Intentamos obtener la ubicación real del usuario
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const userLat = position.coords.latitude;
          const userLng = position.coords.longitude;
          this.map.setView([userLat, userLng], 13);
          this.renderHeatmap(L);
        },
        (error) => {
          console.warn('Ubicación denegada o error, usando Madrid por defecto.', error);
          this.map.setView([40.4167, -3.7037], 13);
          this.renderHeatmap(L);
        },
        {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 0,
        },
      );
    } else {
      this.map.setView([40.4167, -3.7037], 13);
      this.renderHeatmap(L);
    }
  }

  private async renderHeatmap(L: any): Promise<void> {
    try {
      console.log('🔍 [DEBUG STEP 1] Iniciando petición al servicio...');
      const incidents = await this.incidentService.getAllIncidentsForAnalytics();

      console.log('📊 [DEBUG STEP 2] Datos crudos recibidos de la API:', incidents);

      if (!incidents || incidents.length === 0) {
        console.warn('⚠️ [DEBUG ALERT] El array de incidencias está VACÍO.');
        return;
      }

      const heatPoints = [];

      for (let i = 0; i < incidents.length; i++) {
        const inc = incidents[i];
        const lat = Number(inc.latitude);
        const lng = Number(inc.longitude);

        if (isNaN(lat) || isNaN(lng) || lat === 0 || lng === 0) {
          console.error(`❌ [DEBUG ERROR] Coordenadas inválidas en index ${i}: Lat: ${inc.latitude}, Lng: ${inc.longitude}`);
          continue;
        }

        let intensity = 0.4;
        if (inc.priority === 'high') intensity = 1.0;
        else if (inc.priority === 'medium') intensity = 0.7;

        heatPoints.push([lat, lng, intensity]);
      }

      console.log(`🔥 [DEBUG STEP 3] Puntos depurados (Total: ${heatPoints.length}):`, heatPoints);

      if (this.heatLayer) {
        this.map.removeLayer(this.heatLayer);
      }

      // Consumimos directamente la función inyectada globalmente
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

      console.log('✅ [DEBUG STEP 4] Capa de calor añadida con éxito.');
    } catch (error) {
      console.error('💥 [DEBUG CRITICAL] Error en el renderizado:', error);
    }
  }

  ngOnDestroy(): void {
    // Desvinculamos el mapa del DOM al salir de la pantalla para evitar fugas de memoria
    if (this.isBrowser && this.map) {
      this.map.remove();
    }
  }
}
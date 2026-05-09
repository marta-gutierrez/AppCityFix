import {
  Component,
  AfterViewInit,
  inject,
  PLATFORM_ID,
  ViewChild,
  ElementRef,
  OnDestroy
} from '@angular/core';

import { Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';
import gsap from 'gsap';

type IncidentStatus = 'reported' | 'assigned' | 'in_progress' | 'resolved';

interface Incident {
  id: number;
  lat: number;
  lng: number;
  status: IncidentStatus;
}

@Component({
  selector: 'app-home',
  standalone: true,
  templateUrl: './home.html',
  styleUrls: ['./home.css']
})
export class HomeComponent implements AfterViewInit, OnDestroy {

  constructor(private router: Router) {}
  
  platformId = inject(PLATFORM_ID);

  @ViewChild('sheet') sheet!: ElementRef;

  drawerOpen = false;
  bottomOpen = false;

  map: any;
  private resizeObserver?: ResizeObserver;
  private destroyed = false;

  incidents: Incident[] = [
  { id: 1, lat: 41.3851, lng: 2.1734, status: 'reported' },
  { id: 2, lat: 41.387, lng: 2.170, status: 'assigned' },
  { id: 3, lat: 41.389, lng: 2.175, status: 'in_progress' },
  { id: 4, lat: 41.382, lng: 2.178, status: 'resolved' }
  ];

  async ngAfterViewInit() {
    if (!isPlatformBrowser(this.platformId)) return;
    this.destroyed = false;

    const L = await import('leaflet');

    const mapElement = document.getElementById('map');

    if (!mapElement) return;

    //Inicializar mapa solo cuando el contenedor tenga tamaño real
    this.map = L.map('map', {
    zoomControl: false
    }).setView([41.3851, 2.1734], 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap'
    }).addTo(this.map);

    L.control.zoom({ position: 'topright' }).addTo(this.map);

    this.addMarkers(L);

    setTimeout(() => {
      this.map.invalidateSize();
    }, 0);

    gsap.set(this.sheet.nativeElement, { y: 220 });
  }

  ngOnDestroy() {
  this.destroyed = true;

  this.resizeObserver?.disconnect();
  
  if (this.map) {
    this.map.remove();
    this.map = null;
  }
}

  private waitForElementSize(el: HTMLElement): Promise<void> {
    return new Promise(resolve => {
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

    // mapa se adapta automáticamente por ResizeObserver
  }

  openSheet() {
    gsap.to(this.sheet.nativeElement, {
      y: 0,
      duration: 0.4,
      ease: 'power3.out'
    });

    this.bottomOpen = true;
  }

  closeSheet() {
    gsap.to(this.sheet.nativeElement, {
      y: 220,
      duration: 0.4,
      ease: 'power3.inOut'
    });

    this.bottomOpen = false;
  }

  getColor(status: IncidentStatus): string {
  switch (status) {
    case 'reported': return '#ef4444';
    case 'assigned': return '#f59e0b';
    case 'in_progress': return '#3b82f6';
    case 'resolved': return '#10b981';
  }
}

  addMarkers(L: any) {
  this.incidents.forEach(incident => {

    const marker = L.circleMarker([incident.lat, incident.lng], {
      radius: 10,
      color: '#fff',
      weight: 2,
      fillColor: this.getColor(incident.status),
      fillOpacity: 1
    }).addTo(this.map);

    marker.bindPopup(`
      <strong>Incidencia #${incident.id}</strong><br/>
      Estado: ${incident.status}
    `);
  });
}

goToNewIncident() {
  this.router.navigate(['/new-incident']);
}

goToHistory() {
  this.router.navigate(['/history']);
}

}
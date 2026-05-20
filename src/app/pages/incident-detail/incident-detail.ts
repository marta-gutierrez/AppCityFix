import { Component, OnInit, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { IncidentService } from '../../services/incident.service';
import { Router } from '@angular/router';

type IncidentStatus = 'reported' | 'assigned' | 'in_progress' | 'resolved' | 'closed';

interface Incident {
  id: string;
  title: string;
  description?: string;
  image?: string;
  status: IncidentStatus;
  category: string;
  created_at: string;

  resolutionImage?: string;
  resolutionComment?: string;
}

@Component({
  selector: 'app-incident-detail',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './incident-detail.html',
  styleUrls: ['./incident-detail.css'],
})
export class IncidentDetailComponent implements OnInit {
  constructor(
    private location: Location,
    private route: ActivatedRoute,
    private incidentService: IncidentService,
    private router: Router,
  ) {}

  incident = signal<Incident | null>(null);
  loading = signal(true);
  reopenComment = '';

  getColor(status: IncidentStatus): string {
    const colors = {
      reported: '#ef4444',
      assigned: '#f59e0b',
      in_progress: '#3b82f6',
      resolved: '#10b981',
      closed: '#6b7280',
    };
    return colors[status] || '#9ca3af';
  }

  goBack() {
    this.location.back();
  }

  reopen() {
    if (!this.reopenComment.trim() || !this.incident()) return;

    this.incident.update((current) => {
      if (current) {
        return { ...current, status: 'reported' as IncidentStatus };
      }
      return null;
    });

    console.log('Reabierta:', this.reopenComment);
  }

  async delete() {
    const currentIncident = this.incident();

    if (!currentIncident) return;

    const confirmed = confirm('¿Eliminar incidencia? Esta acción no se puede deshacer.');

    if (!confirmed) return;

    try {
      await this.incidentService.deleteIncident(currentIncident.id);

      console.log('Incidencia eliminada');

      // Navegación al historial al borrar una incidencia
      this.router.navigate(['/history']);
    } catch (error) {
      console.error('Error al eliminar:', error);
      alert('No se pudo eliminar la incidencia');
    }
  }

  async ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    await this.loadIncident(id);
  }

  //TODO poner función que traduza las etiquetas literales de la clasificación
  async loadIncident(id: string) {
    this.loading.set(true);

    const data = await this.incidentService.getIncidentById(id);

    if (!data) {
      console.error('Incidencia no encontrada');
      this.loading.set(false);
      return;
    }

    this.incident.set({
      ...data,

      // imagen subida por usuario
      image: data.incident_images?.[0]?.image_url ?? null,

      // imagen de resolución técnico
      resolutionImage: data.resolutions?.[0]?.resolution_image ?? null,

      resolutionComment: data.resolutions?.[0]?.resolution_comment ?? null,
    });

    this.loading.set(false);
  }
}

import { Component, OnInit, signal, computed, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { IncidentService } from '../../services/incident.service';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { isPlatformBrowser } from '@angular/common';

type IncidentStatus = 'reported' | 'assigned' | 'in_progress' | 'resolved' | 'closed';

interface Incident {
  id: string;
  title: string;
  description?: string;
  image?: string;
  status: IncidentStatus;
  category: string;
  user_id: string;
  created_at: string;

  resolutionImage?: string;
  resolutionComment?: string;
  resolutions?: any[];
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
    @Inject(PLATFORM_ID) private platformId: Object,
    private location: Location,
    private route: ActivatedRoute,
    private incidentService: IncidentService,
    private router: Router,
    public authService: AuthService,
  ) {}

  incident = signal<Incident | null>(null);
  loading = signal(true);
  currentUserRole = signal<string>(localStorage.getItem('user_role') || 'user');
  isTechnician = computed(() => this.currentUserRole() === 'technician');
  protected currentUserId = signal<string | null>(null);

  reopenComment = '';
  reopenFeedback = computed(() => {
    const current = this.incident();
    if (!current) return null;

    if (!current.resolutions || current.resolutions.length === 0) return null;

    const latestResolution = current.resolutions[0];

    const feedbacks = latestResolution.resolution_feedback;

    if (!feedbacks || feedbacks.length === 0) return null;
    return feedbacks[feedbacks.length - 1];
  });

  canDelete = computed(() => {
    const incident = this.incident();
    const myId = this.currentUserId();

    if (!incident || !myId) return false;

    const creatorId = incident['user_id'];
    const estadoValido = incident.status === 'reported' || incident.status === 'assigned';
    const esPropietario = creatorId === myId;

    return estadoValido && esPropietario;
  });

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

  translateStatus(status: string): string {
  const statusMap: Record<string, string> = {
    'reported': 'Reportada',
    'assigned': 'Asignada',
    'in_progress': 'En Progreso',
    'resolved': 'Resuelta',
    'rejected': 'Rechazada',
    'reopened': 'Reabierta'
  };

  // Si el estado no está en el mapa devuelve el texto original
  return statusMap[status] || status;
}
  
translateCategory(category: string): string {
  const categoryMap: Record<string, string> = {
    'senalizacion': 'Señalización vial',
    'iluminacion': 'Iluminación pública',
    'zonas_verdes': 'Zonas verdes',
    'mobiliario': 'Mobiliario urbano',
    'calzada': 'Calzada y aceras',
    'otros': 'Otros'
  };

  return categoryMap[category] || category;
}

  goBack() {
    this.location.back();
  }

  async reopen() {
    const comment = this.reopenComment.trim();
    const currentIncident = this.incident();

    if (!comment || !currentIncident) return;

    const resolutions = currentIncident.resolutions;

    // El backend ordena las resoluciones DESC, la más reciente es la posición [0]
    const latestResolution =
      Array.isArray(resolutions) && resolutions.length > 0 ? resolutions[0] : resolutions;

    if (!latestResolution?.id) {
      alert('No se ha podido localizar la resolución activa de esta incidencia.');
      return;
    }

    try {
      await this.incidentService.reopenIncident(currentIncident.id, latestResolution.id, comment);

      this.incident.update((current) => {
        if (current) {
          return { ...current, status: 'assigned' };
        }
        return null;
      });

      // Limpieza de interfaz y recarga
      this.reopenComment = '';
      alert('La incidencia ha sido reabierta. El servicio técnico será notificado.');

      await this.loadIncident(currentIncident.id);
    } catch (error) {
      alert('Hubo un problema al tramitar la reapertura. Inténtelo de nuevo.');
    }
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

  if (isPlatformBrowser(this.platformId)) {
    
    this.authService.getCurrentUser()
      .then(user => {
        
        if (user && user.id) {
          this.currentUserId.set(user.id);
        }
      })
      .catch(err => console.error('Error en ngOnInit:', err));
  }

  await this.loadIncident(id);
}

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
      resolutions: data.resolutions ?? [],
      image: data.incident_images?.[0]?.image_url ?? null,
      resolutionImage: data.resolutions?.[0]?.resolution_image ?? null,
      resolutionComment: data.resolutions?.[0]?.resolution_comment ?? null,
    });

    this.loading.set(false);
  }
}

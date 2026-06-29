import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IncidentService } from '../../services/incident.service';
import { TechNavComponent } from '../tech-nav/tech-nav';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-tech-tasks',
  standalone: true,
  imports: [CommonModule, FormsModule, TechNavComponent],
  templateUrl: './tech-tasks.html',
  styleUrls: ['./tech-tasks.css'],
})
export class TechTasksComponent implements OnInit {
  allTasks = signal<any[]>([]);
  currentFilter = signal<string>('assigned');
  loading = signal<boolean>(true);

  isModalOpen = signal<boolean>(false);
  selectedTaskId = signal<string | null>(null);
  resolutionComment = signal<string>('');
  imagePreview = signal<string | null>(null);
  selectedFile: File | null = null;

  filteredTasks = computed(() => {
    const tasks = this.allTasks();
    const filter = this.currentFilter();
    if (filter === 'all') return tasks;
    return tasks.filter((t) => t.status === filter);
  });

  constructor(
    private incidentService: IncidentService,
    private router: Router,
    private http: HttpClient,
    private authService: AuthService,
  ) {}

  async ngOnInit() {
    this.enviarUbicacionActual();
    await this.loadTasks();
  }

  async loadTasks() {
    this.loading.set(true);
    try {
      const data = await this.incidentService.getTechnicianIncidents();
      this.allTasks.set(data || []);
    } catch (error) {
      console.error('Error cargando tareas:', error);
    } finally {
      this.loading.set(false);
    }
  }

  // Limpiar datos al abrir el modal
  openResolutionModal(taskId: string) {
    this.selectedTaskId.set(taskId);
    this.resolutionComment.set('');
    this.imagePreview.set(null);
    this.selectedFile = null;
    this.isModalOpen.set(true);
  }

  closeResolutionModal() {
    this.isModalOpen.set(false);
    this.selectedTaskId.set(null);
  }

  // Procesar la imagen subida por el operario
  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.selectedFile = file;
      const reader = new FileReader();
      reader.onload = () => {
        this.imagePreview.set(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  }

  translateCategory(category: string): string {
    const categoryMap: Record<string, string> = {
      senalizacion: 'Señalización vial',
      iluminacion: 'Iluminación pública',
      zonas_verdes: 'Zonas verdes y jardines',
      mobiliario: 'Mobiliario urbano',
      calzada: 'Calzada y aceras',
      otros: 'Otros',
    };

    return categoryMap[category] || category;
  }

  // Envío de toda la evidencia acumulada al backend
  async submitResolution() {
    const taskId = this.selectedTaskId();
    const comment = this.resolutionComment().trim();

    if (!taskId || !comment || !this.selectedFile) return;

    this.loading.set(true);
    try {
      await this.incidentService.updateIncidentStatus(taskId, 'resolved', {
        comment: comment,
        file: this.selectedFile,
      });

      // Actualizar la UI local para quitar o mover la tarea
      this.allTasks.update((tasks) =>
        tasks.map((t) =>
          t.id === taskId ? { ...t, status: 'resolved', resolutionComment: comment } : t,
        ),
      );

      this.closeResolutionModal();
    } catch (error) {
      alert('Error al guardar la resolución técnica de la incidencia.');
    } finally {
      this.loading.set(false);
    }
  }

  async updateStatus(incidentId: string, newStatus: string) {
    if (newStatus === 'resolved') {
      this.openResolutionModal(incidentId);
      return;
    }

    try {
      await this.incidentService.updateIncidentStatus(incidentId, newStatus);
      this.allTasks.update((tasks) =>
        tasks.map((t) => (t.id === incidentId ? { ...t, status: newStatus } : t)),
      );
    } catch (error) {
      alert('No se pudo actualizar el estado');
    }
  }
  goToDetail(id: string) {
    this.router.navigate(['/incident', id]);
  }

  async enviarUbicacionActual() {

    const currentUser = await this.authService.getCurrentUser();

    if (!currentUser || !currentUser.id) {
      console.error('No se ha encontrado un técnico logueado válido.');
      return;
    }

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = {
            userId: currentUser.id,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };

          this.http.post('http://localhost:3000/api/technician/location', coords).subscribe({
            next: (res) => console.log('GPS enviado al backend con éxito', res),
            error: (err) => {
              console.error('Error al enviar el GPS al backend:', err);
            },
          });
        },
        (error) => {
          console.error('El técnico denegó el permiso de ubicación o hubo un fallo', error);
        },
        { enableHighAccuracy: true },
      );
    }
  }
}

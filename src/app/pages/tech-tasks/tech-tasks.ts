import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms'; // ⚠️ IMPRESCINDIBLE PARA EL COMENTARIO
import { IncidentService } from '../../services/incident.service';
import { TechNavComponent } from '../tech-nav/tech-nav';
import { Router } from '@angular/router';

@Component({
  selector: 'app-tech-tasks',
  standalone: true,
  imports: [CommonModule, FormsModule, TechNavComponent], // Añadido FormsModule
  templateUrl: './tech-tasks.html',
  styleUrls: ['./tech-tasks.css']
})
export class TechTasksComponent implements OnInit {
  
  allTasks = signal<any[]>([]);
  currentFilter = signal<string>('assigned');
  loading = signal<boolean>(true);

  // ESTADOS DEL MODAL DE RESOLUCIÓN
  isModalOpen = signal<boolean>(false);
  selectedTaskId = signal<string | null>(null);
  resolutionComment = signal<string>('');
  imagePreview = signal<string | null>(null);
  selectedFile: File | null = null;

  filteredTasks = computed(() => {
    const tasks = this.allTasks();
    const filter = this.currentFilter();
    if (filter === 'all') return tasks;
    return tasks.filter(t => t.status === filter);
  });

  constructor(private incidentService: IncidentService, private router: Router,) {}

  async ngOnInit() {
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

  // 1. Abre el modal limpiando cualquier residuo de datos anterior
  openResolutionModal(taskId: string) {
    this.selectedTaskId.set(taskId);
    this.resolutionComment.set('');
    this.imagePreview.set(null);
    this.selectedFile = null;
    this.isModalOpen.set(true);
  }

  // 2. Cierra el modal de forma segura
  closeResolutionModal() {
    this.isModalOpen.set(false);
    this.selectedTaskId.set(null);
  }

  // 3. Procesa la imagen seleccionada por el operario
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

  // 4. Envía toda la evidencia acumulada al backend/servicio
  async submitResolution() {
    const taskId = this.selectedTaskId();
    const comment = this.resolutionComment().trim();
    
    if (!taskId || !comment || !this.selectedFile) return;

    this.loading.set(true);
    try {
      // ⚠️ Asegúrate de que tu servicio acepte el comentario y archivo en tu backend (Node.js/Supabase)
      await this.incidentService.updateIncidentStatus(taskId, 'resolved', {
        comment: comment,
        file: this.selectedFile
      });

      // Actualizamos la UI local quitando o moviendo la tarea al instante
      this.allTasks.update(tasks => 
        tasks.map(t => t.id === taskId ? { ...t, status: 'resolved', resolutionComment: comment } : t)
      );

      this.closeResolutionModal();
    } catch (error) {
      alert('Error al guardar la resolución técnica de la incidencia.');
    } finally {
      this.loading.set(false);
    }
  }

  // Mantenemos tu método por si cambian a otros estados rápidos como 'in_progress'
  async updateStatus(incidentId: string, newStatus: string) {
    if (newStatus === 'resolved') {
      this.openResolutionModal(incidentId);
      return;
    }
    
    try {
      await this.incidentService.updateIncidentStatus(incidentId, newStatus);
      this.allTasks.update(tasks => 
        tasks.map(t => t.id === incidentId ? { ...t, status: newStatus } : t)
      );
    } catch (error) {
      alert('No se pudo actualizar el estado');
    }
  }
    goToDetail(id: string) {
    this.router.navigate(['/incident', id]);
  }
}
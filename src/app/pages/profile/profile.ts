import { Component, OnInit, signal, computed } from '@angular/core'; // Añadimos signal y computed
import { CommonModule, Location } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { IncidentService } from '../../services/incident.service';
import { UserService } from '../../services/user.service';

interface User {
  name: string;
  email: string;
}

interface Stats {
  reported: number;
  resolved: number;
  inProgress: number;
  open: number;
}

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './profile.html',
  styleUrls: ['./profile.css'],
})
export class ProfileComponent implements OnInit {
  constructor(
    private location: Location,
    private router: Router,
    private authService: AuthService,
    private incidentService: IncidentService,
    private userService: UserService,
  ) {}

  user = signal<User | null>(null);
  loading = signal(true);
  protected notificationsEnabled = signal<boolean>(false);

  stats = signal<Stats>({
    reported: 0,
    resolved: 0,
    inProgress: 0,
    open: 0,
  });

  // Las señales computadas reemplazan a los getters y se actualizan solas cuando 'stats' cambia
  totalIncidents = computed(() => this.stats().reported);

  resolutionRate = computed(() => {
    const { reported, resolved } = this.stats();
    if (reported === 0) return 0;
    return Math.round((resolved / reported) * 100);
  });

  async ngOnInit() {
    this.loading.set(true);

    try {
      const [userData, statsData] = await Promise.all([
        this.authService.getCurrentUser(),
        this.incidentService.getUserStats(),
      ]);

      this.user.set(userData);

      if (userData) {

        const estadoPreferido =
          userData.notifications_enabled ?? userData.notificationsEnabled ?? true;

        this.notificationsEnabled.set(estadoPreferido);
      }

      if (statsData) {
        this.stats.set(statsData);
      }
    } catch (error) {
      console.error('Error cargando perfil:', error);
    } finally {
      this.loading.set(false);
    }
  }

  async toggleNotifications(event: Event) {
    const checkbox = event.target as HTMLInputElement;
    const newValue = checkbox.checked;

    try {
      await this.userService.updateNotificationSettings(newValue);
      this.notificationsEnabled.set(newValue);
      console.log(`Preferencia guardada en el servidor: ${newValue}`);
    } catch (error) {
      console.error('Error al guardar en el servidor:', error);
      // Si la petición falla, revertir el switch visualmente
      checkbox.checked = !newValue;
      this.notificationsEnabled.set(!newValue);
      alert('No se pudo actualizar tu configuración de notificaciones.');
    }
  }

  async logout() {
  if (!confirm('¿Seguro que deseas cerrar sesión?')) return;

  try {
    await this.authService.logout();
    this.router.navigate(['/']);
  } catch (error) {
    console.error('No se pudo redirigir tras el logout:', error);
  }
}

  goBack() {
    this.location.back();
  }
}

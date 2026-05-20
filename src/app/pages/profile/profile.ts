import { Component, OnInit, signal, computed } from '@angular/core'; // Añadimos signal y computed
import { CommonModule, Location } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { IncidentService } from '../../services/incident.service';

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
  styleUrls: ['./profile.css']
})
export class ProfileComponent implements OnInit {

  constructor(
    private location: Location,
    private router: Router,
    private authService: AuthService,
    private incidentService: IncidentService
  ) {}

  user = signal<User | null>(null);
  loading = signal(true);
  notificationsEnabled = signal(true);
  
  stats = signal<Stats>({
    reported: 0,
    resolved: 0,
    inProgress: 0,
    open: 0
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
      // Se lanzan ambas peticiones en paralelo para ir más rápido
      const [userData, statsData] = await Promise.all([
        this.authService.getCurrentUser(),
        this.incidentService.getUserStats()
      ]);

      this.user.set(userData);
      if (statsData) {
        this.stats.set(statsData);
      }
    } catch (error) {
      console.error('Error cargando perfil:', error);
    } finally {
      this.loading.set(false);
    }
  }

  toggleNotifications() {
    // .update() Invierte el valor booleano
    // TODO? se podría poner un switch con animaciones en lugar de una checkbox
    this.notificationsEnabled.update(value => !value);
    console.log('Notificaciones:', this.notificationsEnabled());
  }

  async logout() {
    if (!confirm('¿Cerrar sesión?')) return;
    await this.authService.logout();
    this.router.navigate(['/']);
  }

  goBack() {
    this.location.back();
  }
}
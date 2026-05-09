import { Component } from '@angular/core';
import { CommonModule, Location } from '@angular/common';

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
export class ProfileComponent {

  constructor(private location: Location) {}

  // MOCK USER
  user: User = {
    name: 'Juan Pérez',
    email: 'juan@email.com'
  };

  // MOCK STATS
  stats: Stats = {
    reported: 12,
    resolved: 8,
    inProgress: 2,
    open: 2
  };

  //MOCK SETTINGS
  notificationsEnabled: boolean = true;

  goBack() {
    this.location.back();
  }

  toggleNotifications() {
    this.notificationsEnabled = !this.notificationsEnabled;
    console.log('Notificaciones:', this.notificationsEnabled);
  }

  logout() {
    if (confirm('¿Cerrar sesión?')) {
      console.log('Logout');
      // aquí iría router.navigate('/login') en el futuro
    }
  }

  get totalIncidents(): number {
    return this.stats.reported;
  }

  get resolutionRate(): number {
    if (this.stats.reported === 0) return 0;
    return Math.round((this.stats.resolved / this.stats.reported) * 100);
  }
}
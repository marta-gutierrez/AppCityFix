import {
  Component,
  inject,
  signal,
  PLATFORM_ID
} from '@angular/core';

import {
  CommonModule,
  Location,
  isPlatformBrowser
} from '@angular/common';

import { Router } from '@angular/router';
import { IncidentService } from '../../services/incident.service';

type IncidentStatus =
  | 'reported'
  | 'assigned'
  | 'in_progress'
  | 'resolved';

interface Incident {
  id: string;
  title: string;
  description: string;
  status: IncidentStatus;
  created_at: string;
}

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './history.html',
  styleUrls: ['./history.css'],
})
export class HistoryComponent {

  platformId = inject(PLATFORM_ID);

  constructor(
    private location: Location,
    private router: Router,
    private incidentService: IncidentService
  ) {}

  loading = signal(true);
  incidents = signal<Incident[]>([]);

  ngOnInit() {

    if (!isPlatformBrowser(this.platformId)) return;

    this.loadIncidents();
  }

  async loadIncidents() {

    this.loading.set(true);

    const data = await this.incidentService.getUserIncidents();

    this.incidents.set(data);
    this.loading.set(false);
  }

  getColor(status: string): string {
    switch (status) {
      case 'reported':
        return '#ef4444';

      case 'assigned':
        return '#f59e0b';

      case 'in_progress':
        return '#3b82f6';

      case 'resolved':
        return '#10b981';

      case 'closed':
        return '#6b7280';

      default:
        return '#9ca3af';
    }
  }

  goBack() {
    this.location.back();
  }

  goToHome() {
  this.router.navigate(['/home']);
}

  goToDetail(id: string) {
    this.router.navigate(['/incident', id]);
  }
}
import { Component } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router } from '@angular/router';

type IncidentStatus = 'reported' | 'assigned' | 'in_progress' | 'resolved';

interface Incident {
  id: number;
  title: string;
  description: string;
  status: IncidentStatus;
  date: string;
}

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './history.html',
  styleUrls: ['./history.css']
})
export class HistoryComponent {

  constructor(
    private location: Location,
    private router: Router
  ) {}

  //DATOS MOCK
  incidents: Incident[] = [
    {
      id: 1,
      title: 'Farola rota',
      description: 'No funciona desde hace días...',
      status: 'reported',
      date: '2026-05-01'
    },
    {
      id: 2,
      title: 'Bache en la calle',
      description: 'Es bastante grande y peligroso',
      status: 'in_progress',
      date: '2026-04-28'
    },
    {
      id: 3,
      title: 'Señal caída',
      description: 'Señal de stop en el suelo',
      status: 'resolved',
      date: '2026-04-20'
    }
  ];

  getColor(status: IncidentStatus): string {
    switch (status) {
      case 'reported': return '#ef4444';
      case 'assigned': return '#f59e0b';
      case 'in_progress': return '#3b82f6';
      case 'resolved': return '#10b981';
    }
  }

  goBack() {
    this.location.back();
  }

  goToDetail(id: number) {
  console.log('click');
  
  this.router.navigate(['/incident', id]);
  }
}
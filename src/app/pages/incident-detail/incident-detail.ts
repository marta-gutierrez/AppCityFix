import { Component } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { OnInit } from '@angular/core';

type IncidentStatus = 'reported' | 'assigned' | 'in_progress' | 'resolved';

interface Incident {
  id: number;
  title: string;
  description?: string;
  image?: string;
  status: IncidentStatus;
  category: string;
  date: string;

  resolutionImage?: string;
  resolutionComment?: string;
}

@Component({
  selector: 'app-incident-detail',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './incident-detail.html',
  styleUrls: ['./incident-detail.css']
})
export class IncidentDetailComponent implements OnInit {

  constructor(
  private location: Location,
  private route: ActivatedRoute
  ) {}

  incident: Incident = {
    id: 1,
    title: 'Farola rota',
    description: 'La farola no funciona desde hace varios días...',
    status: 'resolved',
    category: 'iluminacion',
    date: '2026-05-01',

    resolutionImage: 'https://via.placeholder.com/400x200',
    resolutionComment: 'Se ha sustituido la bombilla y revisado la instalación.'
  };

  reopenComment: string = '';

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

  reopen() {
    if (!this.reopenComment.trim()) return;

    this.incident.status = 'reported';
    console.log('Reabierta:', this.reopenComment);
  }

  delete() {
    if (confirm('¿Eliminar incidencia?')) {
      console.log('Incidencia eliminada');
    }
  }

  ngOnInit() {
  const id = Number(this.route.snapshot.paramMap.get('id'));
  this.loadIncident(id);
  }

  loadIncident(id: number) {

  //MOCK INCIDENTS
  const mockData: Incident[] = [
  {
    id: 1,
    title: 'Farola rota',
    description: 'No funciona desde hace días...',
    status: 'resolved',
    category: 'iluminacion',
    date: '2026-05-01',
    resolutionImage: 'https://via.placeholder.com/400x200',
    resolutionComment: 'Reparada correctamente'
  },
  {
    id: 2,
    title: 'Bache en la calle',
    description: 'Es bastante grande',
    status: 'in_progress',
    category: 'calzada',
    date: '2026-04-28'
  }
];

  const found = mockData.find(i => i.id === id);

  if (found) {
    this.incident = found;
  } else {
    console.error('Incidencia no encontrada');
  }
}

}
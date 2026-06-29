import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';

@Component({
  selector: 'app-tech-nav',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <nav class="tech-tab-bar">
      <button 
        class="tab-btn" 
        [class.active]="router.url === '/tech-tasks'"
        routerLink="/tech-tasks">
        Mis Tareas
      </button>

      <button 
        class="tab-btn" 
        [class.active]="router.url === '/tech-map'"
        routerLink="/tech-map">
        Mapa
      </button>

      <button 
        class="tab-btn" 
        [class.active]="router.url === '/analytics-heatmap'"
        routerLink="/analytics-heatmap">
        Mapa de Calor
      </button>
    </nav>
  `,
  styles: [`
    .tech-tab-bar {
      display: flex;
      background: #1e293b;
      border-bottom: 2px solid #334155;
      width: 100%;
    }
    .tab-btn {
      flex: 1;
      padding: 14px 0;
      background: transparent;
      border: none;
      color: #94a3b8;
      font-weight: 600;
      font-size: 0.95rem;
      cursor: pointer;
      transition: all 0.2s ease;
      text-align: center;
    }
    .tab-btn:hover {
      color: #f8fafc;
      background: #1e293b;
    }
    .tab-btn.active {
      color: #38bdf8;
      border-bottom: 3px solid #38bdf8;
      background: #0f172a;
    }
  `]
})
export class TechNavComponent {
  constructor(public router: Router) {}
}
import { Routes } from '@angular/router';
import { LoginComponent } from './pages/login/login';
import { RegisterComponent } from './pages/register/register';
import { HomeComponent } from './pages/home/home';
import { NewIncidentComponent } from './pages/new-incident/new-incident';
import { HistoryComponent } from './pages/history/history';
import { IncidentDetailComponent } from './pages/incident-detail/incident-detail';
import { ProfileComponent } from './pages/profile/profile';
import { TechTasksComponent } from './pages/tech-tasks/tech-tasks';
import { AnalyticsHeatmapComponent } from './pages/analytics-heatmap/analytics-heatmap';
import { ResetPasswordComponent } from './pages/reset-password/reset-password';
import { TechMapComponent } from './pages/tech-map/tech-map';

export const routes: Routes = [
  { path: '', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'home', component: HomeComponent },
  { path: 'new-incident', component: NewIncidentComponent},
  { path: 'history', component: HistoryComponent},
  { path: 'incident/:id', component: IncidentDetailComponent },
  { path: 'profile', component: ProfileComponent},
  { path: 'tech-tasks', component: TechTasksComponent},
  { path: 'analytics-heatmap', component: AnalyticsHeatmapComponent},
  { path: 'reset-password', component: ResetPasswordComponent},
  { path: 'tech-map', component: TechMapComponent},
];
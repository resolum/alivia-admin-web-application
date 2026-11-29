import { Routes } from '@angular/router';

/** Care portal of caregivers and relatives: agenda (US-36), medication (US-37), handovers (US-27), home status (US-21, US-22) and autonomy (US-41). */
export const CARE_ROUTES: Routes = [
  { path: 'agenda', loadComponent: () => import('./views/care-agenda/care-agenda').then(module => module.CareAgenda), data: { title: 'Mi agenda' } },
  { path: 'medication', loadComponent: () => import('./views/medication-log/medication-log').then(module => module.MedicationLog), data: { title: 'Medicación' } },
  { path: 'handovers', loadComponent: () => import('./views/handovers/handovers').then(module => module.Handovers), data: { title: 'Relevos' } },
  { path: 'home', loadComponent: () => import('./views/home-status/home-status').then(module => module.HomeStatus), data: { title: 'Estado del hogar' } },
  { path: 'autonomy', loadComponent: () => import('./views/autonomy-metrics/autonomy-metrics').then(module => module.AutonomyMetrics), data: { title: 'Autonomía' } },
  { path: '**', redirectTo: 'agenda' },
];

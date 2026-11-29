import { Routes } from '@angular/router';

/** Configuración > Perfil del negocio of the administration. */
export const BUSINESS_PROFILE_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./views/business-profile/business-profile').then(module => module.BusinessProfile),
    data: { title: 'Perfil del negocio', breadcrumb: [{ label: 'Configuración' }, { label: 'Perfil del negocio' }] } },
];

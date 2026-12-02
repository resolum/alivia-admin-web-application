import { Routes } from '@angular/router';
import { requireAdministration, requireCare, requireSession, requireSubscriptionManager, requireTechnician } from './iam/presentation/guards/require-session.guard';
import { CommercialShell } from './shared/presentation/layout/commercial-shell/commercial-shell';
import { CareShell } from './shared/presentation/layout/care-shell/care-shell';
import { AdminShell } from './shared/presentation/layout/admin-shell/admin-shell';
import { TechnicianShell } from './shared/presentation/layout/technician-shell/technician-shell';
import { ComingSoon } from './shared/presentation/views/coming-soon/coming-soon';

const comingSoon = (path: string, title: string) => ({ path, component: ComingSoon, data: { title } });

export const routes: Routes = [
  { path: 'sign-in', loadChildren: () => import('./iam/presentation/iam.routes').then(module => module.IAM_ROUTES) },
  { path: 'sign-up', loadChildren: () => import('./iam/presentation/iam.routes').then(module => module.SIGN_UP_ROUTES) },
  { path: 'access-denied', canActivate: [requireSession], loadChildren: () => import('./iam/presentation/iam.routes').then(module => module.ACCESS_DENIED_ROUTES) },
  { path: 'activate-account', loadChildren: () => import('./iam/presentation/iam.routes').then(module => module.ACTIVATION_ROUTES) },
  { path: 'forgot-password', loadChildren: () => import('./iam/presentation/iam.routes').then(module => module.FORGOT_PASSWORD_ROUTES) },
  { path: 'reset-password', loadChildren: () => import('./iam/presentation/iam.routes').then(module => module.RESET_PASSWORD_ROUTES) },
  { path: 'technician', component: TechnicianShell, canActivate: [requireSession, requireTechnician], children: [
    { path: '', pathMatch: 'full', redirectTo: 'home' },
    { path: 'home', loadComponent: () => import('./shared/presentation/views/technician-home/technician-home').then(module => module.TechnicianHome), data: { title: 'Inicio' } },
    { path: 'orders', loadChildren: () => import('./operations/presentation/operations.routes').then(module => module.MY_ORDERS_ROUTES) },
    { path: 'calendar', loadChildren: () => import('./operations/presentation/operations.routes').then(module => module.MY_CALENDAR_ROUTES) },
    { path: 'households', loadChildren: () => import('./subscriptions/presentation/subscriptions.routes').then(module => module.MY_HOMES_ROUTES) },
    { path: 'equipment', loadComponent: () => import('./resources/presentation/views/technician-equipment/technician-equipment').then(module => module.TechnicianEquipment), data: { title: 'Equipos y dispositivos' } },
    { path: 'metrics', loadComponent: () => import('./analytics/presentation/views/technician-metrics/technician-metrics').then(module => module.TechnicianMetrics), data: { title: 'Métricas' } },
    { path: '**', redirectTo: 'home' },
  ] },
  { path: 'commercial', component: CommercialShell, canActivate: [requireSession, requireSubscriptionManager], children: [
    { path: '', pathMatch: 'full', redirectTo: 'home' },
    { path: 'home', loadComponent: () => import('./subscriptions/presentation/views/commercial-home/commercial-home').then(module => module.CommercialHome), data: { title: 'Inicio' } },
    { path: 'plans', loadComponent: () => import('./subscriptions/presentation/views/plans-catalog/plans-catalog').then(module => module.PlansCatalog), data: { title: 'Planes' } },
    { path: 'hiring', loadComponent: () => import('./subscriptions/presentation/views/hiring-board/hiring-board').then(module => module.HiringBoard), data: { title: 'Contrataciones' } },
    { path: 'subscriptions', loadChildren: () => import('./subscriptions/presentation/subscriptions.routes').then(module => module.COMMERCIAL_SUBSCRIPTIONS_ROUTES) },
    { path: 'metrics', loadChildren: () => import('./analytics/presentation/analytics.routes').then(module => module.COMMERCIAL_METRICS_ROUTES) },
    { path: '**', redirectTo: 'home' },
  ] },
  { path: 'care', component: CareShell, canActivate: [requireSession, requireCare], children: [
    { path: '', pathMatch: 'full', redirectTo: 'agenda' },
    { path: '', loadChildren: () => import('./assistance/presentation/assistance.routes').then(module => module.CARE_ROUTES) },
  ] },
  { path: '', component: AdminShell, canActivate: [requireSession, requireAdministration], children: [
    { path: '', pathMatch: 'full', redirectTo: 'hcm/contracts' },
    { path: 'home', loadComponent: () => import('./shared/presentation/views/home/home').then(module => module.Home), data: { breadcrumb: [{ label: 'Inicio' }] } },
    { path: 'business-profile', loadChildren: () => import('./business/presentation/business.routes').then(module => module.BUSINESS_PROFILE_ROUTES) },
    { path: 'hcm', loadChildren: () => import('./hcm/presentation/hcm.routes').then(module => module.HCM_ROUTES) },
    { path: 'iam/users', loadChildren: () => import('./iam/presentation/iam.routes').then(module => module.USER_ROLES_ROUTES) },
    { path: 'operations', loadChildren: () => import('./operations/presentation/operations.routes').then(module => module.OPERATIONS_ROUTES) },
    { path: 'plans', loadChildren: () => import('./subscriptions/presentation/subscriptions.routes').then(module => module.PLANS_ROUTES) },
    { path: 'hiring', loadChildren: () => import('./subscriptions/presentation/subscriptions.routes').then(module => module.HIRING_ROUTES) },
    { path: 'subscriptions', loadChildren: () => import('./subscriptions/presentation/subscriptions.routes').then(module => module.SUBSCRIPTIONS_ROUTES) },
    { path: 'households', loadChildren: () => import('./subscriptions/presentation/subscriptions.routes').then(module => module.HOMES_ROUTES) },
    { path: 'devices', loadChildren: () => import('./resources/presentation/resources.routes').then(module => module.DEVICES_ROUTES) },
    { path: 'metrics', loadChildren: () => import('./analytics/presentation/analytics.routes').then(module => module.METRICS_ROUTES) },
    { path: '**', redirectTo: 'hcm/contracts' },
  ] },
];

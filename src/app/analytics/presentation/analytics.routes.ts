import { Routes } from '@angular/router';

const SECTION = 'Analítica';
const METRICS = { label: 'Métricas', link: '/metrics' };
/** Trail shown in the admin top bar; the last item is the current page. */
const trail = (...items: (string | { label: string; link: string })[]) => ({ breadcrumb: items.map(item => typeof item === 'string' ? { label: item } : item) });

/** Analítica of the administration: the business overview (US-40) and the sales metrics (US-39). */
export const METRICS_ROUTES: Routes = [
  { path: 'sales', loadComponent: () => import('./views/sales-metrics/sales-metrics').then(module => module.SalesMetrics), data: { ...trail(SECTION, METRICS, 'Ventas'), back: '/metrics' } },
  { path: '', loadComponent: () => import('./views/business-overview/business-overview').then(module => module.BusinessOverview), data: trail(SECTION, 'Métricas') },
];

/** Sales metrics in the subscription manager's commercial portal (US-39). */
export const COMMERCIAL_METRICS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./views/sales-metrics/sales-metrics').then(module => module.SalesMetrics), data: { title: 'Métricas de ventas' } },
];

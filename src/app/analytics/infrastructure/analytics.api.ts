import { Injectable } from '@angular/core';
import { ACCESS_TOKEN_KEY, API_BASE_URL, API_PATHS } from '../../shared/infrastructure/api.config';
import { BusinessOverview, periodOf, SalesMetrics } from '../domain/metric.entity';

export class AnalyticsApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); this.name = 'AnalyticsApiError'; }
}

/** Sales metrics (US-39) and the business overview (US-40). Periods are Lima dates, both included. */
@Injectable({ providedIn: 'root' })
export class AnalyticsApi {
  sales(from: string, to: string, planId: number | null): Promise<SalesMetrics> {
    const query = this.query(from, to);
    if (planId !== null) query.set('planId', String(planId));
    return this.request(`${API_PATHS.analyticsSales}?${query}`, 'las métricas de ventas');
  }

  overview(from: string, to: string): Promise<BusinessOverview> {
    return this.request(`${API_PATHS.analyticsOverview}?${this.query(from, to)}`, 'las métricas globales');
  }

  private query(from: string, to: string): URLSearchParams { return new URLSearchParams(periodOf(from, to)); }

  private async request<T>(path: string, what: string): Promise<T> {
    const headers = new Headers({ Accept: 'application/json' });
    const token = typeof window === 'undefined' ? null : window.sessionStorage.getItem(ACCESS_TOKEN_KEY) ?? window.localStorage.getItem(ACCESS_TOKEN_KEY);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    let response: Response;
    try { response = await fetch(`${API_BASE_URL}${path}`, { headers }); }
    catch { throw new AnalyticsApiError('Sin conexión con Alivia. Revisa tu red e inténtalo de nuevo.', 0); }
    if (!response.ok) throw new AnalyticsApiError(messageOf(response.status, what), response.status);
    return await response.json() as T;
  }
}

function messageOf(status: number, what: string): string {
  if (status === 401) return 'Tu sesión terminó. Vuelve a iniciar sesión.';
  if (status === 403) return `Tu rol no tiene acceso a ${what}.`;
  if (status === 400) return 'El periodo no es válido: revisa las fechas (máximo 366 días).';
  return `No se pudo consultar ${what} (${status}).`;
}

import { HiringRequest } from '../../subscriptions/domain/hiring-request.entity';

/** Revenue by currency code; amounts of different currencies are never added together. */
export type Revenue = Record<string, number>;
export interface SalesFigures { hirings: number; subscriptionsSold: number; revenue: Revenue; }

/** GET /analytics/sales: the period, its breakdowns and the previous period of the same length. */
export interface SalesMetrics {
  from: string;
  to: string;
  planId: number | null;
  computedAt: string;
  hasResults: boolean;
  total: SalesFigures;
  byPlan: { planId: number; planCode: string; planName: string; figures: SalesFigures }[];
  byBillingCycle: { billingCycle: string; figures: SalesFigures }[];
  previous: { from: string; to: string; figures: SalesFigures };
}

/** GET /analytics/overview. A section that could not be read is null and named in incompleteSources. */
export interface BusinessOverview {
  from: string;
  to: string;
  computedAt: string;
  commercial: SalesFigures | null;
  subscriptionsByStatus: Record<string, number> | null;
  installations: { total: number; inPeriod: number } | null;
  alertsBySeverity: Record<string, number> | null;
  devicesByConnectionStatus: Record<string, number> | null;
  incompleteSources: string[];
}

export const MAX_DAYS = 366;
const addDays = (date: string, days: number) => { const value = new Date(`${date}T00:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return value.toISOString().slice(0, 10); };

/** Lima dates, both included, as the UTC instants the backend takes: from included, to excluded. */
export function periodOf(from: string, to: string): { from: string; to: string } {
  return { from: new Date(`${from}T00:00:00-05:00`).toISOString(), to: new Date(`${addDays(to, 1)}T00:00:00-05:00`).toISOString() };
}

/** Spanish reason the period cannot be asked for, or null when it can. */
export function periodError(from: string, to: string): string | null {
  if (!from || !to) return 'Elige el inicio y el fin del periodo.';
  if (from > to) return 'El inicio del periodo es posterior a su fin.';
  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000 + 1;
  return days > MAX_DAYS ? `El periodo no puede superar ${MAX_DAYS} días.` : null;
}

/** The same number of days just before the period, as Lima dates. */
export function previousPeriod(from: string, to: string): { from: string; to: string } {
  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000 + 1;
  return { from: addDays(from, -days), to: addDays(from, -1) };
}

/** Change from the previous value; percent is null when there was nothing to compare with. */
export function delta(current: number, previous: number): { diff: number; percent: number | null } {
  return { diff: current - previous, percent: previous ? Math.round(((current - previous) / previous) * 100) : null };
}

/** Every currency of either side, so a currency that disappeared still shows its drop. */
export const currenciesOf = (...revenues: Revenue[]) => [...new Set(revenues.flatMap(revenue => Object.keys(revenue)))].sort((a, b) => a.localeCompare(b));

export function money(amount: number, currency: string): string {
  try { return new Intl.NumberFormat('es-PE', { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount); }
  catch { return `${currency} ${amount.toFixed(2)}`; }
}

export const cycleLabel: Record<string, string> = { MONTHLY: 'Mensual', ANNUAL: 'Anual' };

export type HiringState = 'COMPLETED' | 'PENDING' | 'CANCELED';
export const hiringStateLabel: Record<HiringState, string> = { COMPLETED: 'Completadas', PENDING: 'Pendientes', CANCELED: 'Canceladas' };
const CLOSED: readonly string[] = ['CANCELED', 'REFUNDED', 'PAYMENT_REJECTED', 'FAILED'];

/** Installed homes are completed; a released, refunded or failed payment ends the process; anything else is still open. */
export function hiringState(request: Pick<HiringRequest, 'stage' | 'paymentStatus'>): HiringState {
  if (request.stage === 'COMPLETED') return 'COMPLETED';
  return request.paymentStatus && CLOSED.includes(request.paymentStatus) ? 'CANCELED' : 'PENDING';
}

/** Hiring processes last updated inside the period (UTC instants, to excluded), counted by state. */
export function hiringsByState(requests: readonly Pick<HiringRequest, 'stage' | 'paymentStatus' | 'updatedAt' | 'planCode'>[],
  period: { from: string; to: string }, planCode: string | null): Record<HiringState, number> {
  const counts: Record<HiringState, number> = { COMPLETED: 0, PENDING: 0, CANCELED: 0 };
  const from = Date.parse(period.from); const to = Date.parse(period.to);
  for (const request of requests) {
    const at = Date.parse(request.updatedAt);
    if (at >= from && at < to && (!planCode || request.planCode === planCode)) counts[hiringState(request)]++;
  }
  return counts;
}

export const subscriptionStatusLabel: Record<string, string> = { ACTIVE: 'Activas', PENDING_PAYMENT: 'Pendientes de pago', PAST_DUE: 'Con pago vencido', CANCELED: 'Canceladas' };
export const severityLabel: Record<string, string> = { CRITICAL: 'Críticas', IMPORTANT: 'Importantes', PREVENTIVE: 'Preventivas', INFORMATIVE: 'Informativas' };
export const connectionLabel: Record<string, string> = { CONNECTED: 'Conectados', DISCONNECTED: 'Desconectados', UNKNOWN: 'Sin reportes' };
export const sourceLabel: Record<string, string> = { sales: 'ventas', subscriptions: 'suscripciones', installations: 'instalaciones', alerts: 'alertas', devices: 'dispositivos' };

export const sum = (counts: Record<string, number> | null | undefined) => Object.values(counts ?? {}).reduce((total, value) => total + value, 0);

/** Rows of a count map, largest first, with their share of the total for a bar. */
export function shares(counts: Record<string, number>, labels: Record<string, string>): { key: string; label: string; value: number; share: number }[] {
  const total = sum(counts);
  return Object.entries(counts).sort(([, a], [, b]) => b - a)
    .map(([key, value]) => ({ key, label: labels[key] ?? key, value, share: total ? value / total : 0 }));
}

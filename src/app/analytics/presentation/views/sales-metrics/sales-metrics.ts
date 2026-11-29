import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { limaToday } from '../../../../operations/domain/technical-order.entity';
import { Plan } from '../../../../subscriptions/domain/plan.entity';
import { HiringRequest } from '../../../../subscriptions/domain/hiring-request.entity';
import { HiringRequestsApi } from '../../../../subscriptions/infrastructure/hiring-requests.api';
import { PlansApi } from '../../../../subscriptions/infrastructure/plans.api';
import {
  currenciesOf, cycleLabel, delta, HiringState, hiringsByState, hiringStateLabel, money, periodError, periodOf, previousPeriod,
  SalesFigures, SalesMetrics as Metrics, shares,
} from '../../../domain/metric.entity';
import { AnalyticsApi } from '../../../infrastructure/analytics.api';

const dateFormat = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
const stampFormat = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Lima' });
const addDays = (date: string, days: number) => { const value = new Date(`${date}T00:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return value.toISOString().slice(0, 10); };
const STATES: HiringState[] = ['COMPLETED', 'PENDING', 'CANCELED'];

/** Sales, activations and revenue of a period by plan, billing cycle and hiring state, compared with another period (US-39). */
@Component({ selector: 'app-sales-metrics', imports: [FormsModule], templateUrl: './sales-metrics.html', styleUrl: './sales-metrics.css' })
export class SalesMetrics implements OnInit {
  private readonly api = inject(AnalyticsApi);
  private readonly plansApi = inject(PlansApi);
  private readonly hiringApi = inject(HiringRequestsApi);

  protected readonly from = signal(addDays(limaToday(), -29));
  protected readonly to = signal(limaToday());
  protected readonly planId = signal<number | null>(null);
  protected readonly compare = signal<'previous' | 'custom'>('previous');
  protected readonly compareFrom = signal(previousPeriod(this.from(), this.to()).from);
  protected readonly compareTo = signal(previousPeriod(this.from(), this.to()).to);

  protected readonly plans = signal<Plan[]>([]);
  protected readonly metrics = signal<Metrics | null>(null);
  /** Figures of the period chosen to compare with; null while it is the backend's previous period. */
  private readonly other = signal<{ from: string; to: string; figures: SalesFigures } | null>(null);
  private readonly hirings = signal<HiringRequest[] | null>(null);
  protected readonly hiringsError = signal<string | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly invalid = signal<string | null>(null);
  /** Filters of the figures on screen, so the labels never describe filters not yet applied. */
  private readonly applied = signal({ from: this.from(), to: this.to(), planId: null as number | null });

  protected readonly cycleLabel = cycleLabel;
  protected readonly stateLabel = hiringStateLabel;
  protected readonly states = STATES;
  protected readonly money = money;

  protected readonly comparison = computed(() => {
    const data = this.metrics();
    if (!data) return null;
    const other = this.other() ?? data.previous;
    const current = data.total; const before = other.figures;
    return {
      label: this.other() ? `frente a ${this.day(other.from)} al ${this.day(other.to)}` : 'frente al periodo anterior',
      rows: [
        { label: 'Ventas concluidas', hint: 'Contrataciones con pago autorizado', now: current.hirings, before: before.hirings, change: delta(current.hirings, before.hirings) },
        { label: 'Suscripciones activadas', hint: 'Con el cobro capturado', now: current.subscriptionsSold, before: before.subscriptionsSold, change: delta(current.subscriptionsSold, before.subscriptionsSold) },
      ],
      revenue: currenciesOf(current.revenue, before.revenue).map(currency => {
        const now = current.revenue[currency] ?? 0; const was = before.revenue[currency] ?? 0;
        return { currency, now, before: was, change: delta(now, was) };
      }),
    };
  });

  /** Bars scaled to the plan or cycle that sold most. */
  protected readonly byPlan = computed(() => this.bars((this.metrics()?.byPlan ?? []).map(row => ({ key: String(row.planId), label: row.planName, figures: row.figures }))));
  protected readonly byCycle = computed(() => this.bars((this.metrics()?.byBillingCycle ?? []).map(row => ({ key: row.billingCycle, label: cycleLabel[row.billingCycle] ?? row.billingCycle, figures: row.figures }))));

  protected readonly hiringStates = computed(() => {
    const requests = this.hirings();
    if (!requests) return null;
    const applied = this.applied();
    const code = this.plans().find(plan => plan.id === applied.planId)?.code ?? null;
    const counts = hiringsByState(requests, periodOf(applied.from, applied.to), code);
    return shares(counts, hiringStateLabel).sort((a, b) => STATES.indexOf(a.key as HiringState) - STATES.indexOf(b.key as HiringState));
  });

  ngOnInit(): void { void this.initialize(); }

  private async initialize(): Promise<void> {
    this.plansApi.listPlans().then(plans => this.plans.set(plans), () => this.plans.set([]));
    await this.load();
  }

  protected setPeriod(from: string, to: string): void {
    this.from.set(from); this.to.set(to);
    if (this.compare() === 'previous' && !periodError(from, to)) { const before = previousPeriod(from, to); this.compareFrom.set(before.from); this.compareTo.set(before.to); }
  }

  protected async load(): Promise<void> {
    const invalid = periodError(this.from(), this.to()) ?? (this.compare() === 'custom' ? periodError(this.compareFrom(), this.compareTo()) : null);
    this.invalid.set(invalid);
    if (invalid) return;
    this.loading.set(true); this.error.set(null);
    const applied = { from: this.from(), to: this.to(), planId: this.planId() };
    try {
      const [metrics, other] = await Promise.all([
        this.api.sales(applied.from, applied.to, applied.planId),
        this.compare() === 'custom' ? this.api.sales(this.compareFrom(), this.compareTo(), applied.planId) : Promise.resolve(null),
      ]);
      this.metrics.set(metrics);
      this.other.set(other && { from: this.compareFrom(), to: this.compareTo(), figures: other.total });
      this.applied.set(applied);
    } catch (error) {
      this.metrics.set(null);
      this.error.set(error instanceof Error ? error.message : 'No se pudo consultar las métricas de ventas.');
    } finally { this.loading.set(false); }
    void this.loadHirings();
  }

  private async loadHirings(): Promise<void> {
    if (this.hirings()) return;
    try { this.hirings.set(await this.hiringApi.listHiringRequests()); this.hiringsError.set(null); }
    catch (error) { this.hiringsError.set(error instanceof Error ? error.message : 'No se pudieron leer las contrataciones.'); }
  }

  protected planName(): string | null { const id = this.applied().planId; return id === null ? null : this.plans().find(plan => plan.id === id)?.name ?? `Plan ${id}`; }
  protected appliedRange(): string { return `${this.day(this.applied().from)} al ${this.day(this.applied().to)}`; }
  protected stamp(value: string): string { return stampFormat.format(new Date(value)); }
  protected revenueText(revenue: Record<string, number>): string {
    const entries = Object.entries(revenue);
    return entries.length ? entries.map(([currency, amount]) => money(amount, currency)).join(' + ') : 'Sin importe';
  }
  protected signed(value: number): string { return value > 0 ? `+${value}` : String(value); }

  /** "01 nov 2026" from a Lima date. */
  private day(date: string): string { return dateFormat.format(new Date(`${date}T00:00:00Z`)); }

  private bars(rows: { key: string; label: string; figures: SalesFigures }[]) {
    const top = Math.max(1, ...rows.map(row => row.figures.subscriptionsSold));
    return rows.map(row => ({ ...row, share: row.figures.subscriptionsSold / top }));
  }
}

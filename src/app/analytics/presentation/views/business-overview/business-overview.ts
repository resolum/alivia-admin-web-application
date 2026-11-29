import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { limaToday } from '../../../../operations/domain/technical-order.entity';
import { Plan } from '../../../../subscriptions/domain/plan.entity';
import { PlansApi } from '../../../../subscriptions/infrastructure/plans.api';
import {
  BusinessOverview as Overview, connectionLabel, money, periodError, SalesFigures, severityLabel, shares, sourceLabel,
  subscriptionStatusLabel, sum,
} from '../../../domain/metric.entity';
import { AnalyticsApi } from '../../../infrastructure/analytics.api';

const stampFormat = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Lima' });
const addDays = (date: string, days: number) => { const value = new Date(`${date}T00:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return value.toISOString().slice(0, 10); };

type Key = 'subscriptions' | 'sales' | 'installations' | 'alerts' | 'devices';
interface Indicator { key: Key; label: string; value: string | null; hint: string; link: string | null; rows: { key: string; label: string; value: number; share: number }[] }

/** Global indicators of the business with filters, breakdown and last update; administrators only (US-40). */
@Component({ selector: 'app-business-overview', imports: [FormsModule, RouterLink], templateUrl: './business-overview.html', styleUrl: './business-overview.css' })
export class BusinessOverview implements OnInit {
  private readonly api = inject(AnalyticsApi);
  private readonly plansApi = inject(PlansApi);

  protected readonly from = signal(addDays(limaToday(), -29));
  protected readonly to = signal(limaToday());
  protected readonly planId = signal<number | null>(null);
  protected readonly status = signal('ACTIVE');
  protected readonly plans = signal<Plan[]>([]);
  protected readonly overview = signal<Overview | null>(null);
  /** Commercial figures of one plan; the overview itself has no plan filter, so a plan narrows only the sales. */
  private readonly planSales = signal<SalesFigures | null>(null);
  /** Plan of the figures on screen, so the hint never names a plan not yet applied. */
  private readonly appliedPlanId = signal<number | null>(null);
  protected readonly selected = signal<Key | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly denied = signal(false);
  protected readonly invalid = signal<string | null>(null);
  protected readonly statusLabel = subscriptionStatusLabel;
  protected readonly statuses = Object.keys(subscriptionStatusLabel);

  protected readonly indicators = computed<Indicator[]>(() => {
    const data = this.overview();
    if (!data) return [];
    const commercial = this.planSales() ?? data.commercial;
    const subs = data.subscriptionsByStatus;
    const plan = this.plans().find(item => item.id === this.appliedPlanId())?.name;
    return [
      { key: 'subscriptions', label: `Suscripciones ${(subscriptionStatusLabel[this.status()] ?? this.status()).toLowerCase()}`, value: subs ? String(subs[this.status()] ?? 0) : null,
        hint: 'Estado actual, sin límite de periodo', link: '/subscriptions', rows: subs ? shares(subs, subscriptionStatusLabel) : [] },
      { key: 'sales', label: 'Ventas concluidas', value: commercial ? String(commercial.hirings) : null,
        hint: plan ? `Solo ${plan}` : 'Contrataciones con pago autorizado', link: '/hiring',
        rows: commercial ? [{ key: 'hirings', label: 'Contrataciones con pago autorizado', value: commercial.hirings, share: 1 },
          { key: 'sold', label: 'Cobros capturados', value: commercial.subscriptionsSold, share: commercial.hirings ? commercial.subscriptionsSold / commercial.hirings : 0 }] : [] },
      { key: 'installations', label: 'Instalaciones realizadas', value: data.installations ? String(data.installations.inPeriod) : null,
        hint: data.installations ? `${data.installations.total} en total` : 'Aprobadas en el periodo', link: '/households',
        rows: data.installations ? [{ key: 'period', label: 'En el periodo', value: data.installations.inPeriod, share: data.installations.total ? data.installations.inPeriod / data.installations.total : 0 },
          { key: 'total', label: 'Desde el inicio', value: data.installations.total, share: 1 }] : [] },
      { key: 'alerts', label: 'Solicitudes de soporte', value: data.alertsBySeverity ? String(sum(data.alertsBySeverity)) : null,
        hint: 'Alertas de los hogares en el periodo', link: null, rows: data.alertsBySeverity ? shares(data.alertsBySeverity, severityLabel) : [] },
      { key: 'devices', label: 'Dispositivos operativos', value: data.devicesByConnectionStatus ? String(data.devicesByConnectionStatus['CONNECTED'] ?? 0) : null,
        hint: data.devicesByConnectionStatus ? `de ${sum(data.devicesByConnectionStatus)} que reportaron` : 'Último estado conocido', link: '/devices',
        rows: data.devicesByConnectionStatus ? shares(data.devicesByConnectionStatus, connectionLabel) : [] },
    ];
  });

  protected readonly detail = computed(() => this.indicators().find(item => item.key === this.selected()) ?? null);
  protected readonly revenue = computed(() => Object.entries((this.planSales() ?? this.overview()?.commercial)?.revenue ?? {}));
  protected readonly missing = computed(() => (this.overview()?.incompleteSources ?? []).map(source => sourceLabel[source] ?? source).join(', '));
  /** Every section answered and all of them are zero: there is nothing to show yet. */
  protected readonly empty = computed(() => {
    const data = this.overview();
    return !!data && !data.incompleteSources.length && !sum(data.subscriptionsByStatus) && !data.commercial?.hirings
      && !data.installations?.total && !sum(data.alertsBySeverity) && !sum(data.devicesByConnectionStatus);
  });

  ngOnInit(): void { void this.initialize(); }

  private async initialize(): Promise<void> {
    this.plansApi.listPlans().then(plans => this.plans.set(plans), () => this.plans.set([]));
    await this.load();
  }

  protected async load(): Promise<void> {
    const invalid = periodError(this.from(), this.to());
    this.invalid.set(invalid);
    if (invalid) return;
    this.loading.set(true); this.error.set(null);
    const planId = this.planId();
    try {
      const [overview, sales] = await Promise.all([
        this.api.overview(this.from(), this.to()),
        planId === null ? Promise.resolve(null) : this.api.sales(this.from(), this.to(), planId),
      ]);
      this.overview.set(overview); this.planSales.set(sales?.total ?? null); this.appliedPlanId.set(planId);
    } catch (error) {
      const status = (error as { status?: number }).status;
      // Without the administrator role nothing commercial stays on screen.
      if (status === 403) { this.denied.set(true); this.overview.set(null); }
      this.error.set(error instanceof Error ? error.message : 'No se pudo consultar las métricas globales.');
    } finally { this.loading.set(false); }
  }

  protected select(key: Key): void { this.selected.update(current => current === key ? null : key); }
  protected stamp(value: string): string { return stampFormat.format(new Date(value)); }
  protected money(amount: number, currency: string): string { return money(amount, currency); }
}

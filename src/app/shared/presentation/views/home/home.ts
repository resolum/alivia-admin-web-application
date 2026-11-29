import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnalyticsApi } from '../../../../analytics/infrastructure/analytics.api';
import { ContractsApi } from '../../../../hcm/infrastructure/contracts.api';
import { EmployeesApi } from '../../../../hcm/infrastructure/employees.api';
import { WorkSchedulesApi } from '../../../../hcm/infrastructure/work-schedules.api';
import { IamStore } from '../../../../iam/application/iam.store';
import { limaToday, orderCode, serviceTypeLabel, stageLabel, stageOf, TechnicalOrder, window as timeWindow } from '../../../../operations/domain/technical-order.entity';
import { TechnicalOrdersApi } from '../../../../operations/infrastructure/technical-orders.api';
import { HiringRequest, needsAttention } from '../../../../subscriptions/domain/hiring-request.entity';
import { isRenewingSoon, Subscription } from '../../../../subscriptions/domain/subscription.entity';
import { HiringRequestsApi } from '../../../../subscriptions/infrastructure/hiring-requests.api';
import { SubscriptionsApi } from '../../../../subscriptions/infrastructure/subscriptions.api';
import { hiringState } from '../../../../analytics/domain/metric.entity';
import { greeting, ordersSummary, staffSummary } from '../../../domain/dashboard';
import { districtOf } from '../../../domain/map-links';

const addDays = (date: string, days: number) => { const value = new Date(`${date}T00:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return value.toISOString().slice(0, 10); };
/** undefined while loading, null when the source failed: a failed source is never shown as zero. */
type Source<T> = T | null | undefined;
const settle = <T>(promise: Promise<T>, set: (value: T | null) => void) => promise.then(set, () => set(null));

/** Inicio of the administration: what needs a decision today across operations, hiring, staff and devices. */
@Component({ selector: 'app-home', imports: [RouterLink], templateUrl: './home.html', styleUrl: './home.css' })
export class Home implements OnInit {
  private readonly iam = inject(IamStore);
  private readonly ordersApi = inject(TechnicalOrdersApi);
  private readonly hiringApi = inject(HiringRequestsApi);
  private readonly subscriptionsApi = inject(SubscriptionsApi);
  private readonly employeesApi = inject(EmployeesApi);
  private readonly contractsApi = inject(ContractsApi);
  private readonly schedulesApi = inject(WorkSchedulesApi);
  private readonly analyticsApi = inject(AnalyticsApi);

  protected readonly today = limaToday();
  protected readonly greeting = signal(greeting());
  protected readonly name = signal<string | null>(null);
  private readonly orders = signal<Source<TechnicalOrder[]>>(undefined);
  private readonly hirings = signal<Source<HiringRequest[]>>(undefined);
  private readonly subscriptions = signal<Source<Subscription[]>>(undefined);
  private readonly staff = signal<Source<ReturnType<typeof staffSummary>>>(undefined);
  protected readonly devices = signal<Source<Record<string, number>>>(undefined);

  protected readonly orderStats = computed(() => { const orders = this.orders(); return orders ? ordersSummary(orders, this.today) : orders; });
  protected readonly hiringStats = computed(() => {
    const hirings = this.hirings();
    if (!hirings) return hirings;
    const open = hirings.filter(request => hiringState(request) === 'PENDING');
    return { open: open.length, followUp: open.filter(needsAttention).length };
  });
  protected readonly subscriptionStats = computed(() => {
    const subscriptions = this.subscriptions();
    if (!subscriptions) return subscriptions;
    return { attention: subscriptions.filter(item => item.status === 'ATTENTION').length, renewing: subscriptions.filter(item => isRenewingSoon(item)).length };
  });
  protected readonly staffStats = this.staff.asReadonly();

  protected readonly serviceTypeLabel = serviceTypeLabel;
  protected readonly stageLabel = stageLabel;
  protected readonly stageOf = stageOf;
  protected readonly orderCode = orderCode;
  protected readonly timeWindow = timeWindow;
  protected readonly districtOf = districtOf;
  protected readonly dateText = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Lima' }).format(new Date());

  ngOnInit(): void {
    void this.iam.staffName().then(name => this.name.set(name?.split(' ')[0] ?? null), () => undefined);
    void settle(this.ordersApi.listOrders(), value => this.orders.set(value));
    void settle(this.hiringApi.listHiringRequests(), value => this.hirings.set(value));
    void settle(this.subscriptionsApi.listSubscriptions(), value => this.subscriptions.set(value));
    void settle(this.analyticsApi.overview(addDays(this.today, -29), this.today).then(overview => overview.devicesByConnectionStatus), value => this.devices.set(value));
    void settle(Promise.all([
      this.employeesApi.listAllEmployees(),
      this.contractsApi.listContracts({ search: '', status: 'ALL', modality: 'ALL', page: 0, size: 200 }),
      this.schedulesApi.getWorkScheduleSummary(),
    ]).then(([employees, contracts, schedules]) => staffSummary(employees, contracts, schedules.employeesWithSchedule, this.today)), value => this.staff.set(value));
  }

  /** A loading source reads as an ellipsis and a failed one (or a count it cannot complete) as unavailable, never as 0. */
  protected value<T extends object>(source: Source<T>, key: keyof T): string {
    if (source === undefined) return '…';
    if (source === null) return 'No disponible';
    const count = source[key] as number | null | undefined;
    // A key missing from a count map is zero; null is a count the source could not complete.
    return count === null ? 'No disponible' : String(count ?? 0);
  }
}

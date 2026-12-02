import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HiringRequestsApi } from '../../../../subscriptions/infrastructure/hiring-requests.api';
import { PlansApi } from '../../../../subscriptions/infrastructure/plans.api';
import { SalesMetrics as Metrics } from '../../../domain/metric.entity';
import { AnalyticsApi } from '../../../infrastructure/analytics.api';
import { SalesMetrics } from './sales-metrics';

const figures = (hirings: number, sold: number, revenue: Record<string, number>) => ({ hirings, subscriptionsSold: sold, revenue });
const metrics = (overrides: Partial<Metrics> = {}): Metrics => ({
  from: '2026-11-01T05:00:00Z', to: '2026-12-01T05:00:00Z', planId: null, computedAt: '2026-11-30T15:00:00Z', hasResults: true,
  total: figures(12, 10, { PEN: 990 }),
  byPlan: [{ planId: 1, planCode: 'MINIMUM', planName: 'Plan Esencial', figures: figures(8, 7, { PEN: 693 }) }, { planId: 2, planCode: 'CUSTOM', planName: 'Plan a medida', figures: figures(4, 3, { PEN: 297 }) }],
  byBillingCycle: [{ billingCycle: 'MONTHLY', figures: figures(12, 10, { PEN: 990 }) }],
  previous: { from: '2026-10-02T05:00:00Z', to: '2026-11-01T05:00:00Z', figures: figures(8, 5, { PEN: 495 }) },
  ...overrides,
});

function setup(sales: ReturnType<typeof vi.fn>, hirings = vi.fn().mockResolvedValue([])) {
  TestBed.configureTestingModule({ providers: [
    { provide: AnalyticsApi, useValue: { sales } },
    { provide: PlansApi, useValue: { listPlans: vi.fn().mockResolvedValue([{ id: 1, code: 'MINIMUM', name: 'Plan Esencial' }]) } },
    { provide: HiringRequestsApi, useValue: { listHiringRequests: hirings } },
  ] });
  const fixture = TestBed.createComponent(SalesMetrics);
  return { fixture, element: fixture.nativeElement as HTMLElement };
}
async function settle(fixture: ComponentFixture<SalesMetrics>) { fixture.detectChanges(); await new Promise(resolve => setTimeout(resolve)); fixture.detectChanges(); }

describe('SalesMetrics', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('shows the period figures compared with the previous period, by plan and by cycle', async () => {
    const { fixture, element } = setup(vi.fn().mockResolvedValue(metrics()));
    await settle(fixture);
    const kpis = (element.querySelector('.kpis')?.textContent ?? '').replace(/\s+/g, ' ');
    expect(kpis).toContain('12');
    expect(kpis).toContain('+4 (+50 %) frente al periodo anterior (8)');
    expect(kpis).toContain('+5 (+100 %)');
    expect(kpis).toMatch(/S\/\s?990/);
    expect(element.querySelector('#plan-title')?.parentElement?.textContent).toContain('Plan a medida');
    expect(element.querySelector('#cycle-title')?.parentElement?.textContent).toContain('Mensual');
  });

  it('counts the hiring processes of the period by state', async () => {
    const now = new Date().toISOString();
    const hirings = vi.fn().mockResolvedValue([
      { stage: 'COMPLETED', paymentStatus: 'SUCCEEDED', updatedAt: now, planCode: 'MINIMUM' },
      { stage: 'REQUEST_AND_PAYMENT', paymentStatus: 'CANCELED', updatedAt: now, planCode: 'MINIMUM' },
      { stage: 'INSTALLATION', paymentStatus: 'PREAUTHORIZED', updatedAt: now, planCode: 'CUSTOM' },
    ]);
    const { fixture, element } = setup(vi.fn().mockResolvedValue(metrics()), hirings);
    await settle(fixture); await settle(fixture);
    const legend = [...element.querySelectorAll('.legend li')].map(item => item.textContent?.replace(/\s+/g, ' ').trim());
    expect(legend).toEqual(['Completadas 1', 'Pendientes 1', 'Canceladas 1']);
  });

  it('says there are no sales instead of showing zeros', async () => {
    const { fixture, element } = setup(vi.fn().mockResolvedValue(metrics({ hasResults: false, total: figures(0, 0, {}), byPlan: [], byBillingCycle: [] })));
    await settle(fixture);
    expect(element.querySelector('.empty')?.textContent).toContain('No hay ventas para estos filtros');
    expect(element.querySelector('.kpis')).toBeNull();
  });

  it('compares with another period chosen by the manager', async () => {
    const sales = vi.fn().mockResolvedValueOnce(metrics()).mockResolvedValueOnce(metrics()).mockResolvedValueOnce(metrics({ total: figures(6, 6, { PEN: 594 }) }));
    const { fixture, element } = setup(sales);
    await settle(fixture);
    const component = fixture.componentInstance as unknown as { compare: { set(v: string): void }; compareFrom: { set(v: string): void }; compareTo: { set(v: string): void }; load(): Promise<void> };
    component.compare.set('custom'); component.compareFrom.set('2025-11-01'); component.compareTo.set('2025-11-30');
    await component.load(); await settle(fixture);
    expect(sales).toHaveBeenLastCalledWith('2025-11-01', '2025-11-30', null);
    expect(element.querySelector('.kpis')?.textContent?.replace(/\s+/g, ' ')).toContain('+6 (+100 %) frente a 01 nov. 2025 al 30 nov. 2025 (6)');
  });

  it('does not ask for an invalid period', async () => {
    const sales = vi.fn().mockResolvedValue(metrics());
    const { fixture, element } = setup(sales);
    await settle(fixture);
    const component = fixture.componentInstance as unknown as { setPeriod(a: string, b: string): void; load(): Promise<void> };
    component.setPeriod('2026-12-01', '2026-11-01');
    await component.load(); fixture.detectChanges();
    expect(sales).toHaveBeenCalledTimes(1);
    expect(element.querySelector('.invalid')?.textContent).toContain('posterior');
  });
});

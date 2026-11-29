import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PlansApi } from '../../../../subscriptions/infrastructure/plans.api';
import { BusinessOverview as Overview } from '../../../domain/metric.entity';
import { AnalyticsApi, AnalyticsApiError } from '../../../infrastructure/analytics.api';
import { BusinessOverview } from './business-overview';

const overview = (overrides: Partial<Overview> = {}): Overview => ({
  from: '2026-11-01T05:00:00Z', to: '2026-12-01T05:00:00Z', computedAt: '2026-11-30T15:00:00Z',
  commercial: { hirings: 12, subscriptionsSold: 10, revenue: { PEN: 990 } },
  subscriptionsByStatus: { ACTIVE: 40, CANCELED: 3 }, installations: { total: 35, inPeriod: 6 },
  alertsBySeverity: { CRITICAL: 2, INFORMATIVE: 5 }, devicesByConnectionStatus: { CONNECTED: 120, DISCONNECTED: 4 },
  incompleteSources: [], ...overrides,
});

function setup(api: { overview: ReturnType<typeof vi.fn>; sales?: ReturnType<typeof vi.fn> }) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AnalyticsApi, useValue: api },
    { provide: PlansApi, useValue: { listPlans: vi.fn().mockResolvedValue([{ id: 1, code: 'MINIMUM', name: 'Plan Esencial' }]) } }] });
  const fixture = TestBed.createComponent(BusinessOverview);
  return { fixture, element: fixture.nativeElement as HTMLElement };
}
async function settle(fixture: ComponentFixture<BusinessOverview>) { fixture.detectChanges(); await new Promise(resolve => setTimeout(resolve)); fixture.detectChanges(); }
const values = (element: HTMLElement) => [...element.querySelectorAll('.indicator strong')].map(item => item.textContent?.trim());

describe('BusinessOverview', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('shows the five indicators and the time of the last update', async () => {
    const { fixture, element } = setup({ overview: vi.fn().mockResolvedValue(overview()) });
    await settle(fixture);
    expect(values(element)).toEqual(['40', '12', '6', '7', '120']);
    expect(element.querySelector('.updated')?.textContent).toContain('2026');
  });

  it('opens the breakdown of an indicator with a link to its operations', async () => {
    const { fixture, element } = setup({ overview: vi.fn().mockResolvedValue(overview()) });
    await settle(fixture);
    (element.querySelectorAll('.indicator')[3] as HTMLButtonElement).click();
    fixture.detectChanges();
    const detail = element.querySelector('.detail')?.textContent ?? '';
    expect(detail).toContain('Informativas');
    expect(detail).toContain('Críticas');
    expect(element.querySelector('.detail a')).toBeNull();
    (element.querySelectorAll('.indicator')[4] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(element.querySelector('.detail a')?.getAttribute('href')).toBe('/devices');
  });

  it('narrows only the commercial indicators to a plan and the subscriptions to a status', async () => {
    const sales = vi.fn().mockResolvedValue({ total: { hirings: 3, subscriptionsSold: 2, revenue: { PEN: 198 } } });
    const { fixture, element } = setup({ overview: vi.fn().mockResolvedValue(overview()), sales });
    await settle(fixture);
    const component = fixture.componentInstance as unknown as { planId: { set(v: number): void }; status: { set(v: string): void }; load(): Promise<void> };
    component.planId.set(1); component.status.set('CANCELED');
    await component.load(); fixture.detectChanges();
    expect(sales).toHaveBeenCalledWith(expect.any(String), expect.any(String), 1);
    expect(values(element)).toEqual(['3', '3', '6', '7', '120']);
  });

  it('shows a section that could not be read as unavailable, never as zero', async () => {
    const { fixture, element } = setup({ overview: vi.fn().mockResolvedValue(overview({ devicesByConnectionStatus: null, incompleteSources: ['devices'] })) });
    await settle(fixture);
    expect(values(element)[4]).toBe('No disponible');
    expect(element.querySelector('.partial')?.textContent).toContain('dispositivos');
  });

  it('says when there is no data yet', async () => {
    const empty = overview({ commercial: { hirings: 0, subscriptionsSold: 0, revenue: {} }, subscriptionsByStatus: {}, installations: { total: 0, inPeriod: 0 }, alertsBySeverity: {}, devicesByConnectionStatus: {} });
    const { fixture, element } = setup({ overview: vi.fn().mockResolvedValue(empty) });
    await settle(fixture);
    expect(element.querySelector('.empty')?.textContent).toContain('Aún no hay operaciones');
  });

  it('denies access without the administrator role and shows no figures', async () => {
    const { fixture, element } = setup({ overview: vi.fn().mockRejectedValue(new AnalyticsApiError('Tu rol no tiene acceso a las métricas globales.', 403)) });
    await settle(fixture);
    expect(element.querySelector('.restricted')?.textContent).toContain('Acceso restringido');
    expect(element.querySelector('.indicators')).toBeNull();
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AnalyticsApi } from '../../../../analytics/infrastructure/analytics.api';
import { ContractsApi } from '../../../../hcm/infrastructure/contracts.api';
import { EmployeesApi } from '../../../../hcm/infrastructure/employees.api';
import { WorkSchedulesApi } from '../../../../hcm/infrastructure/work-schedules.api';
import { IamStore } from '../../../../iam/application/iam.store';
import { limaToday } from '../../../../operations/domain/technical-order.entity';
import { TechnicalOrdersApi } from '../../../../operations/infrastructure/technical-orders.api';
import { HiringRequestsApi } from '../../../../subscriptions/infrastructure/hiring-requests.api';
import { SubscriptionsApi } from '../../../../subscriptions/infrastructure/subscriptions.api';
import { Home } from './home';

const today = limaToday();
const orders = [
  { id: 7, code: 'ORD-0305', serviceType: 'MAINTENANCE', incidentId: 4, status: 'SCHEDULED', date: today, startTime: '11:00', endTime: '12:30', technicianId: null, technicianName: null, contactName: 'H. Quispe', directions: 'Av. Primavera 1450, Surco', startedAt: null },
  { id: 8, code: 'ORD-0312', serviceType: 'INSTALLATION', incidentId: null, status: 'SCHEDULED', date: today, startTime: '14:00', endTime: '15:30', technicianId: 2, technicianName: 'J. Silva', contactName: 'H. Martínez', directions: null, startedAt: null },
];

function setup(overrides: { orders?: ReturnType<typeof vi.fn>; devices?: ReturnType<typeof vi.fn> } = {}) {
  TestBed.configureTestingModule({ providers: [
    provideRouter([]),
    { provide: IamStore, useValue: { staffName: vi.fn().mockResolvedValue('Valeria Morales') } },
    { provide: TechnicalOrdersApi, useValue: { listOrders: overrides.orders ?? vi.fn().mockResolvedValue(orders) } },
    { provide: HiringRequestsApi, useValue: { listHiringRequests: vi.fn().mockResolvedValue([{ stage: 'REQUEST_AND_PAYMENT', paymentStatus: 'AWAITING_CONFIRMATION' }, { stage: 'COMPLETED', paymentStatus: 'SUCCEEDED' }]) } },
    { provide: SubscriptionsApi, useValue: { listSubscriptions: vi.fn().mockResolvedValue([{ status: 'ATTENTION', nextBilling: '2000-01-01' }]) } },
    { provide: EmployeesApi, useValue: { listAllEmployees: vi.fn().mockResolvedValue([{ id: 1, status: 'ACTIVE' }, { id: 2, status: 'ACTIVE' }]) } },
    { provide: ContractsApi, useValue: { listContracts: vi.fn().mockResolvedValue({ content: [{ employeeId: 1, status: 'ACTIVE', endDate: '2999-01-01' }], totalElements: 1 }) } },
    { provide: WorkSchedulesApi, useValue: { getWorkScheduleSummary: vi.fn().mockResolvedValue({ employeesWithSchedule: 1 }) } },
    { provide: AnalyticsApi, useValue: { overview: overrides.devices ?? vi.fn().mockResolvedValue({ devicesByConnectionStatus: { CONNECTED: 312, DISCONNECTED: 3 } }) } },
  ] });
  const fixture = TestBed.createComponent(Home);
  return { fixture, element: fixture.nativeElement as HTMLElement };
}
async function settle(fixture: ComponentFixture<Home>) { fixture.detectChanges(); await new Promise(resolve => setTimeout(resolve)); fixture.detectChanges(); }
const text = (element: HTMLElement, selector: string) => element.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

describe('Home', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('greets the administrator and shows the counts to act on', async () => {
    const { fixture, element } = setup();
    await settle(fixture);
    expect(text(element, 'h1')).toMatch(/^Buen(os días|as tardes|as noches), Valeria$/);
    const kpis = [...element.querySelectorAll('.kpi strong')].map(item => item.textContent);
    expect(kpis).toEqual(['2', '1', '1', '1']);
    expect(text(element, '.kpi')).toContain('1 sin asignar');
  });

  it('lists today\'s visits with the action each one needs', async () => {
    const { fixture, element } = setup();
    await settle(fixture);
    const rows = [...element.querySelectorAll('.orders tbody tr')];
    expect(rows).toHaveLength(2);
    expect(rows[0]!.classList).toContain('incident');
    expect(rows[0]!.textContent).toContain('Por asignar');
    expect(rows[0]!.textContent).toContain('Surco');
    expect(rows[0]!.querySelector('a')?.textContent).toBe('Asignar');
    expect(rows[0]!.querySelector('a')?.getAttribute('href')).toBe('/operations/7');
    expect(rows[1]!.querySelector('a')?.textContent).toBe('Ver');
  });

  it('shows a source that failed as unavailable, never as zero, and keeps the others', async () => {
    const { fixture, element } = setup({ orders: vi.fn().mockRejectedValue(new Error('x')), devices: vi.fn().mockRejectedValue(new Error('x')) });
    await settle(fixture);
    expect(element.querySelector('.kpi strong')?.textContent).toBe('No disponible');
    expect(text(element, '.orders')).toContain('No se pudieron cargar');
    expect(text(element, '.areas article:last-child')).toContain('No disponible');
    expect(text(element, '.areas article:nth-child(2)')).toContain('Colaboradores activos2');
  });

  it('says when there are no visits today', async () => {
    const { fixture, element } = setup({ orders: vi.fn().mockResolvedValue([]) });
    await settle(fixture);
    expect(text(element, '.orders')).toContain('No hay visitas programadas para hoy');
  });
});

import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { hiringRequest } from '../../../domain/hiring-request.fixtures';
import { basePlan, customPlan } from '../../../domain/plan.fixtures';
import { Subscription, toSubscription } from '../../../domain/subscription.entity';
import { HiringRequestsApi } from '../../../infrastructure/hiring-requests.api';
import { PlansApi } from '../../../infrastructure/plans.api';
import { SubscriptionsApi } from '../../../infrastructure/subscriptions.api';
import { CommercialHome } from './commercial-home';

const subscription = (changes: Partial<Subscription>): Subscription => ({ ...toSubscription(hiringRequest(), undefined), ...changes });

describe('CommercialHome', () => {
  async function render(apis: { requests?: unknown; subscriptions?: unknown; plans?: unknown }) {
    const settle = (value: unknown) => value instanceof Error ? vi.fn().mockRejectedValue(value) : vi.fn().mockResolvedValue(value ?? []);
    TestBed.configureTestingModule({
      imports: [CommercialHome],
      providers: [
        provideRouter([]),
        { provide: HiringRequestsApi, useValue: { listHiringRequests: settle(apis.requests) } },
        { provide: SubscriptionsApi, useValue: { listSubscriptions: settle(apis.subscriptions) } },
        { provide: PlansApi, useValue: { listPlans: settle(apis.plans) } },
      ],
    });
    const fixture = TestBed.createComponent(CommercialHome);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('prioritizes the requests that need attention and lists renewals and plans', async () => {
    const { element } = await render({
      requests: [
        hiringRequest({ id: 'a', code: 'SOL-1', updatedAt: '2026-11-01T00:00:00Z' }),
        hiringRequest({ id: 'b', code: 'SOL-2', paymentStatus: 'FAILED', stage: 'TECHNICAL_EVALUATION' }),
        hiringRequest({ id: 'c', code: 'SOL-3', updatedAt: '2026-11-03T00:00:00Z', stage: 'INSTALLATION' }),
        hiringRequest({ id: 'd', code: 'SOL-4', updatedAt: '2026-10-01T00:00:00Z', stage: 'COMPLETED' }),
        hiringRequest({ id: 'e', code: 'SOL-5', updatedAt: '2026-09-01T00:00:00Z' }),
      ],
      subscriptions: [
        subscription({ id: 's1', status: 'ACTIVE', nextBilling: '2026-12-20T17:00:00Z', contactName: 'Rosa' }),
        subscription({ id: 's2', status: 'ACTIVE', nextBilling: '2026-12-10T17:00:00Z', contactName: null }),
        subscription({ id: 's3', status: 'CANCELED', nextBilling: '2026-12-05T00:00:00Z' }),
      ],
      plans: [basePlan, customPlan],
    });

    const priority = [...element.querySelectorAll('.priority article')];
    expect(priority.map(item => item.querySelector('strong')!.textContent)).toEqual(['SOL-2', 'SOL-3', 'SOL-1', 'SOL-4']);
    expect(priority.map(item => item.querySelector('em')!.textContent)).toEqual(['Evaluación técnica', 'Instalación', 'Solicitud y pago', 'Completada']);
    expect(element.querySelectorAll('.summary strong')[1]!.textContent).toBe('1');
    expect([...element.querySelectorAll('.renewals strong')].map(item => item.textContent)).toEqual(['Hogar de la solicitud', 'Hogar de Rosa']);
    expect(element.querySelector('.renewals time')!.textContent).toMatch(/^10/);
    expect(element.querySelectorAll('.plans article')).toHaveLength(2);
    expect(element.querySelector('.plans b')!.textContent).toBe('2');
  });

  it('shows empty lists without data', async () => {
    const { element } = await render({});

    expect(element.querySelector('.priority')!.textContent).toContain('No hay contrataciones pendientes.');
    expect(element.querySelector('.renewals')!.textContent).toContain('No hay renovaciones próximas.');
  });

  it('reports the first error and retries every list', async () => {
    const { fixture, element } = await render({ requests: new Error('Sin contrataciones'), plans: new Error('Sin planes') });
    expect(element.querySelector('.error-notice')!.textContent).toContain('Sin contrataciones');

    element.querySelector<HTMLButtonElement>('.error-notice button')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(TestBed.inject(HiringRequestsApi).listHiringRequests).toHaveBeenCalledTimes(2);
    expect(TestBed.inject(PlansApi).listPlans).toHaveBeenCalledTimes(2);
  });
});

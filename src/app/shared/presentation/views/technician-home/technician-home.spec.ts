import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { order } from '../../../../operations/domain/technical-order.fixtures';
import { limaToday } from '../../../../operations/domain/technical-order.entity';
import { TechnicalOrdersApi } from '../../../../operations/infrastructure/technical-orders.api';
import { TechnicianHome } from './technician-home';

describe('TechnicianHome', () => {
  async function render(listMine: () => Promise<unknown>) {
    TestBed.configureTestingModule({
      imports: [TechnicianHome],
      providers: [provideRouter([]), { provide: TechnicalOrdersApi, useValue: { listMine: vi.fn(listMine) } }],
    });
    const fixture = TestBed.createComponent(TechnicianHome);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('shows the next visit, the agenda and the counters of the day', async () => {
    const today = limaToday();
    const { element } = await render(() => Promise.resolve([
      order({ id: 1, date: today, startTime: '14:00:00', endTime: '16:00:00', serviceType: 'MAINTENANCE', contactName: 'Luis' }),
      order({ id: 2, date: today, startTime: '08:00:00', endTime: '10:00:00', status: 'COMPLETED', contactName: 'Ana' }),
      order({ id: 3, date: today, startTime: '10:00:00', endTime: '12:00:00', code: null, contactName: null, startedAt: '2026-11-05T15:00:00Z', directions: null, contactPhone: null }),
      order({ id: 4, date: today, status: 'CANCELED' }),
      order({ id: 5, date: '2000-01-01' }),
    ]));

    const counters = [...element.querySelectorAll('.summary strong')].map(item => item.textContent);
    expect(counters).toEqual(['3', '1', '1', '2']);
    expect(element.querySelector('.next-card h2')!.textContent).toBe('Hogar de la solicitud');
    expect(element.querySelector('.next-card')!.textContent).toContain('ORD-3');
    expect(element.querySelector('.next-card')!.textContent).toContain('Dirección por confirmar');
    expect([...element.querySelectorAll('.agenda time')].map(item => item.textContent)).toEqual(['08:00', '10:00', '14:00']);
    expect(element.querySelector('.empty')).toBeNull();
  });

  it('tells the technician when nothing is left for today', async () => {
    const { element } = await render(() => Promise.resolve([order({ date: limaToday(), status: 'COMPLETED' })]));

    expect(element.querySelector('.next-card')).toBeNull();
    expect(element.querySelector('.empty')!.textContent).toContain('No tienes visitas pendientes hoy.');
  });

  it('reports a day that cannot be loaded and retries', async () => {
    const listMine = vi.fn().mockRejectedValueOnce(new Error('Sin conexión')).mockRejectedValueOnce('boom').mockResolvedValue([]);
    const { fixture, element } = await render(listMine);
    expect(element.querySelector('.error-notice')!.textContent).toContain('Sin conexión');

    element.querySelector<HTMLButtonElement>('.error-notice button')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(element.querySelector('.error-notice')!.textContent).toContain('No se pudo cargar tu jornada.');
  });
});

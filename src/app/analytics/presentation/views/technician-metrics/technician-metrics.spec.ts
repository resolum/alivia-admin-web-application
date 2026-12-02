import { TestBed } from '@angular/core/testing';
import { order } from '../../../../operations/domain/technical-order.fixtures';
import { limaToday } from '../../../../operations/domain/technical-order.entity';
import { TechnicalOrdersApi } from '../../../../operations/infrastructure/technical-orders.api';
import { TechnicianMetrics } from './technician-metrics';

describe('TechnicianMetrics', () => {
  async function render(listMine: () => Promise<unknown>) {
    TestBed.configureTestingModule({ providers: [{ provide: TechnicalOrdersApi, useValue: { listMine: vi.fn(listMine) } }] });
    const fixture = TestBed.createComponent(TechnicianMetrics);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('summarizes the orders, their times and the activity of the last week', async () => {
    const today = limaToday();
    const { element } = await render(() => Promise.resolve([
      order({ id: 1, date: today, status: 'COMPLETED', startedAt: '2026-11-05T10:00:00Z', completedAt: '2026-11-05T11:00:00Z' }),
      order({ id: 2, date: today, status: 'COMPLETED', serviceType: 'INSTALLATION', startedAt: '2026-11-05T10:00:00Z', completedAt: '2026-11-05T10:30:00Z' }),
      order({ id: 3, date: today, serviceType: 'MAINTENANCE', startedAt: '2026-11-05T10:00:00Z' }),
      order({ id: 4, date: '2000-01-01' }),
    ]));

    const values = [...element.querySelectorAll('.metric-grid strong')].map(item => item.textContent!.trim());
    expect(values).toEqual(['4', '2', '1', '45min']);
    expect(element.textContent).toContain('50% de efectividad');
    expect(element.textContent).toContain('3 órdenes');
    expect([...element.querySelectorAll('.bar-row b')].map(item => item.textContent)).toEqual(['1', '1', '1']);
  });

  it('shows empty metrics without orders', async () => {
    const { element } = await render(() => Promise.resolve([]));

    expect([...element.querySelectorAll('.metric-grid strong')].map(item => item.textContent!.trim())).toEqual(['0', '0', '0', '—']);
    expect(element.textContent).toContain('0% de efectividad');
  });

  it('reports metrics that cannot be loaded and retries', async () => {
    const listMine = vi.fn().mockRejectedValueOnce(new Error('Sin conexión')).mockRejectedValueOnce('boom').mockResolvedValue([]);
    const { fixture, element } = await render(listMine);
    expect(element.querySelector('.error-notice')!.textContent).toContain('Sin conexión');

    element.querySelector<HTMLButtonElement>('.error-notice button')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(element.querySelector('.error-notice')!.textContent).toContain('No se pudieron cargar tus métricas.');
  });
});

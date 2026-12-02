import { TestBed } from '@angular/core/testing';
import { ResourcesStore } from '../../../application/resources.store';
import { Device, Edge } from '../../../domain/device.entity';
import { ResourcesApi } from '../../../infrastructure/resources.api';
import { TechnicianEquipment } from './technician-equipment';

const settled = () => new Promise(resolve => setTimeout(resolve));

const edge: Edge = { id: 3, businessId: 1, macAddress: 'AA:BB:CC:DD:EE:01', edgeType: 'MICROPHONE_EDGE', status: 'AVAILABLE', installationId: null };
const device: Device = { id: 12, businessId: 1, macAddress: 'AA:BB:CC:DD:EE:02', alias: 'Luz sala', deviceType: 'LIGHT', status: 'IN_USE', installationId: 8 };

describe('TechnicianEquipment', () => {
  async function render(api: Partial<Record<keyof ResourcesApi, unknown>>) {
    TestBed.configureTestingModule({ providers: [{ provide: ResourcesApi, useValue: api }] });
    const store = TestBed.inject(ResourcesStore);
    store.search.set('previous'); store.status.set('BROKEN');
    const fixture = TestBed.createComponent(TechnicianEquipment);
    fixture.detectChanges();
    await settled();
    fixture.detectChanges();
    return { fixture, store, element: fixture.nativeElement as HTMLElement };
  }

  it('lists edges and devices without filters and searches them', async () => {
    const { fixture, store, element } = await render({ listEdges: vi.fn().mockResolvedValue([edge]), listDevices: vi.fn().mockResolvedValue([device]) });

    expect(store.status()).toBe('ALL');
    const cards = [...element.querySelectorAll('.asset-grid article')];
    expect(cards).toHaveLength(2);
    expect(cards[0]!.querySelector('h2')!.textContent).toBe('Edge de control por voz #3');
    expect(cards[0]!.querySelector('span')!.textContent).toBe('EDGE-VOICE-003');
    expect(cards[1]!.querySelector('span')!.textContent).toBe('DEV-0012');
    expect(cards[1]!.querySelector('h2')!.textContent).toBe('Luz sala');
    expect(cards[1]!.querySelector('b')!.className).toBe('in-use');

    const input = element.querySelector('input')!;
    input.value = 'sala'; input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(store.search()).toBe('sala');
    expect(element.querySelectorAll('.asset-grid article')).toHaveLength(1);

    input.value = 'zzz'; input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(element.querySelector('.asset-grid')!.textContent).toContain('No hay equipos que coincidan');
  });

  it('reports an inventory that cannot be loaded and retries', async () => {
    const listDevices = vi.fn().mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValue([device]);
    const { fixture, element } = await render({ listEdges: vi.fn().mockResolvedValue([]), listDevices });
    expect(element.querySelector('.error-notice')!.textContent).toContain('Sin conexión');

    element.querySelector<HTMLButtonElement>('.error-notice button')!.click();
    await settled();
    fixture.detectChanges();
    expect(element.querySelector('.error-notice')).toBeNull();
    expect(element.querySelectorAll('.asset-grid article')).toHaveLength(1);
  });
});

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ResourcesStore } from '../../../application/resources.store';
import { DevicesInventory } from './devices-inventory';

describe('DevicesInventory', () => {
  const light = { id: 1, businessId: 1, alias: 'Luz', macAddress: 'AA:BB:CC:DD:EE:FF', deviceType: 'LIGHT', status: 'AVAILABLE', installationId: null };
  const edge = { id: 2, businessId: 1, macAddress: 'AA:BB:CC:DD:EE:00', edgeType: 'ACTUATOR_EDGE', status: 'IN_USE', installationId: 7 };
  const store = {
    search: signal('old'), status: signal('BROKEN'), load: vi.fn(),
    inCategory: vi.fn((category: string) => category === 'EDGES' ? [edge] : category === 'LIGHT' ? [light] : []),
  };

  beforeEach(() => {
    store.load.mockReset().mockResolvedValue(undefined);
    TestBed.configureTestingModule({ providers: [{ provide: ResourcesStore, useValue: store }] });
  });

  it('loads inventory and groups assets by scope', () => {
    const component = TestBed.runInInjectionContext(() => new DevicesInventory());
    const view = component as unknown as {
      scope: { set(value: string): void }; registering: ReturnType<typeof signal<boolean>>;
      sections(): { category: string; total: number }[]; onSearch(event: Event): void; onStatus(event: Event): void;
      onRegistered(): void; iconOf(category: 'EDGES' | 'LIGHT'): string;
    };
    component.ngOnInit();
    expect(store.load).toHaveBeenCalled();
    expect(store.search()).toBe(''); expect(store.status()).toBe('ALL');
    expect(view.sections().map(section => section.category)).toEqual(['EDGES', 'LIGHT']);
    view.scope.set('EDGES');
    expect(view.sections()).toEqual([expect.objectContaining({ category: 'EDGES', total: 1 })]);
    expect(view.iconOf('EDGES')).toBeTruthy();
    expect(view.iconOf('LIGHT')).toBeTruthy();

    view.onSearch({ target: { value: 'luz' } } as unknown as Event);
    view.onStatus({ target: { value: 'AVAILABLE' } } as unknown as Event);
    expect(store.search()).toBe('luz'); expect(store.status()).toBe('AVAILABLE');
    view.registering.set(true); view.onRegistered();
    expect(view.registering()).toBe(false);
  });
});

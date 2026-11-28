import { TestBed } from '@angular/core/testing';
import { ResourcesStore } from '../../../application/resources.store';
import { RegisterDeviceDialog } from './register-device-dialog';

describe('RegisterDeviceDialog', () => {
  const store = { register: vi.fn() };
  beforeEach(() => TestBed.configureTestingModule({ providers: [{ provide: ResourcesStore, useValue: store }] }));

  it('validates and registers a device', async () => {
    store.register.mockReset().mockResolvedValue(undefined);
    const component = TestBed.runInInjectionContext(() => new RegisterDeviceDialog());
    const view = component as unknown as {
      kind: { set(value: string): void }; alias: { set(value: string): void }; mac: { set(value: string): void };
      canSubmit(): boolean; submit(event: Event): Promise<void>; saving(): boolean; value(event: Event): string;
    };
    component.ngOnInit();
    expect(view.canSubmit()).toBe(false);
    view.kind.set('LIGHT'); view.alias.set('Luz'); view.mac.set('AA:BB:CC:DD:EE:FF');
    await view.submit({ preventDefault: vi.fn() } as unknown as Event);
    expect(store.register).toHaveBeenCalledWith('LIGHT', 'Luz', 'AA:BB:CC:DD:EE:FF');
    expect(view.saving()).toBe(false);
    expect(view.value({ target: { value: 'LIGHT' } } as unknown as Event)).toBe('LIGHT');
  });

  it('shows registration errors and accepts edges without an alias', async () => {
    store.register.mockReset().mockRejectedValue('offline');
    const component = TestBed.runInInjectionContext(() => new RegisterDeviceDialog());
    const view = component as unknown as {
      kind: { set(value: string): void }; mac: { set(value: string): void }; canSubmit(): boolean;
      submit(event: Event): Promise<void>; error(): string | null;
    };
    view.kind.set('ACTUATOR_EDGE'); view.mac.set('AA:BB:CC:DD:EE:00');
    expect(view.canSubmit()).toBe(true);
    await view.submit({ preventDefault: vi.fn() } as unknown as Event);
    expect(view.error()).toContain('registrar');
  });
});

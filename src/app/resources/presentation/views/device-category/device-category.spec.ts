import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of } from 'rxjs';
import { ResourcesStore } from '../../../application/resources.store';
import { DeviceCategory } from './device-category';

describe('DeviceCategory', () => {
  const assets = Array.from({ length: 10 }, (_, index) => ({
    id: index + 1, businessId: 1, alias: `Luz ${index + 1}`, macAddress: `AA:BB:CC:DD:EE:${String(index).padStart(2, '0')}`,
    deviceType: 'LIGHT', status: index === 0 ? 'BROKEN' : 'AVAILABLE', installationId: null,
  }));
  const store = {
    search: signal('old'), status: signal('BROKEN'), counts: signal({ total: 10 }), load: vi.fn(),
    allInCategory: vi.fn(() => assets), inCategory: vi.fn(() => assets),
  };
  const router = { navigate: vi.fn() };

  beforeEach(() => {
    store.load.mockReset().mockResolvedValue(undefined); router.navigate.mockReset();
    TestBed.configureTestingModule({ providers: [
      { provide: ResourcesStore, useValue: store }, { provide: Router, useValue: router },
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ category: 'lights' })) } },
    ] });
  });

  it('computes counters, pages and filtered ranges', () => {
    const component = TestBed.runInInjectionContext(() => new DeviceCategory());
    const view = component as unknown as {
      counts(): { total: number; available: number; attention: number }; pages(): number; visible(): unknown[];
      range(): { from: number; to: number; total: number }; page: ReturnType<typeof signal<number>>;
      pageSize: ReturnType<typeof signal<number>>; pageNumbers(): number[]; onSearch(event: Event): void;
      onStatus(event: Event): void; onPageSize(event: Event): void;
    };
    component.ngOnInit();
    expect(view.counts()).toEqual(expect.objectContaining({ total: 10, available: 9, attention: 1 }));
    expect(view.pages()).toBe(2); expect(view.visible()).toHaveLength(9);
    view.page.set(1); expect(view.range()).toEqual({ from: 10, to: 10, total: 10 });
    expect(view.pageNumbers()).toEqual([0, 1]);
    view.onSearch({ target: { value: 'sala' } } as unknown as Event);
    view.onStatus({ target: { value: 'AVAILABLE' } } as unknown as Event);
    view.onPageSize({ target: { value: '18' } } as unknown as Event);
    expect(store.search()).toBe('sala'); expect(store.status()).toBe('AVAILABLE'); expect(view.pageSize()).toBe(18);
  });
});

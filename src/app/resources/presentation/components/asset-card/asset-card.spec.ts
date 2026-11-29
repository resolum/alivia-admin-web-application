import { TestBed } from '@angular/core/testing';
import { AssetCard } from './asset-card';

describe('AssetCard', () => {
  it('builds the device and edge card views', () => {
    TestBed.configureTestingModule({ imports: [AssetCard] });
    const fixture = TestBed.createComponent(AssetCard);
    fixture.componentRef.setInput('asset', { id: 1, businessId: 1, alias: 'Luz sala', macAddress: 'AA:BB:CC:DD:EE:FF', deviceType: 'LIGHT', status: 'AVAILABLE', installationId: null });
    const view = fixture.componentInstance as unknown as { view(): { title: string; stored: boolean; isEdge: boolean } };
    expect(view.view()).toEqual(expect.objectContaining({ title: 'Luz sala', stored: true, isEdge: false }));

    fixture.componentRef.setInput('asset', { id: 2, businessId: 1, macAddress: 'AA:BB:CC:DD:EE:00', edgeType: 'ACTUATOR_EDGE', status: 'IN_USE', installationId: 7 });
    expect(view.view()).toEqual(expect.objectContaining({ stored: false, isEdge: true }));
  });
});

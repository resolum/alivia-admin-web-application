import { Component, computed, inject, OnInit } from '@angular/core';
import { ResourcesStore } from '../../../application/resources.store';
import { Device, Edge, KIND_LABELS, STATUS_LABELS, deviceCode, edgeAlias, edgeCode, locationOf, statusTone } from '../../../domain/device.entity';

@Component({ selector: 'app-technician-equipment', templateUrl: './technician-equipment.html', styleUrl: './technician-equipment.css' })
export class TechnicianEquipment implements OnInit {
  protected readonly store = inject(ResourcesStore);
  protected readonly assets = computed(() => [...this.store.edges(), ...this.store.devices()]);
  protected readonly labels = STATUS_LABELS;
  protected readonly kind = KIND_LABELS;
  ngOnInit(): void { this.store.search.set(''); this.store.status.set('ALL'); void this.store.load(); }
  protected code(asset: Device | Edge): string { return 'deviceType' in asset ? deviceCode(asset) : edgeCode(asset); }
  protected name(asset: Device | Edge): string { return 'deviceType' in asset ? asset.alias : edgeAlias(asset); }
  protected type(asset: Device | Edge): string { return this.kind['deviceType' in asset ? asset.deviceType : asset.edgeType]; }
  protected location(asset: Device | Edge): string { return locationOf(asset); }
  protected tone(asset: Device | Edge): string { return statusTone(asset.status); }
  protected search(event: Event): void { this.store.search.set((event.target as HTMLInputElement).value); }
}

import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  actionText, AssistedPerson, deviceType, edgeKindLabel, eventTone, eventTypeText, HomeEvent, HomeStatus as Status,
  linkLabel, personName, resultText, stateText, synced, uniqueEvents,
} from '../../../domain/home-status.entity';
import { AssistanceApi } from '../../../infrastructure/assistance.api';

const timeFormat = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Lima' });

/** Last known state of the home's devices and what happened lately, also while the home is offline (US-21, US-22). */
@Component({ selector: 'app-home-status', imports: [FormsModule], templateUrl: './home-status.html', styleUrl: './home-status.css' })
export class HomeStatus implements OnInit {
  private readonly api = inject(AssistanceApi);
  protected readonly persons = signal<AssistedPerson[]>([]);
  protected readonly personId = signal<number | null>(null);
  protected readonly status = signal<Status | null>(null);
  protected readonly events = signal<HomeEvent[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly checkedAt = signal<Date | null>(null);
  protected readonly linkLabel = linkLabel;
  protected readonly edgeKindLabel = edgeKindLabel;
  protected readonly deviceType = deviceType;
  protected readonly stateText = stateText;
  protected readonly eventTypeText = eventTypeText;
  protected readonly resultText = resultText;
  protected readonly actionText = actionText;
  protected readonly eventTone = eventTone;
  protected readonly synced = synced;
  protected readonly personName = personName;

  private readonly deviceNames = computed(() => new Map((this.status()?.devices ?? []).map(device => [device.deviceId, device.alias ?? deviceType(device.type)])));
  protected readonly syncedCount = computed(() => this.events().filter(synced).length);

  ngOnInit(): void { void this.initialize(); }

  private async initialize(): Promise<void> {
    try {
      const persons = await this.api.assistedPersons();
      this.persons.set(persons);
      if (!persons.length) { this.loading.set(false); return; }
      this.personId.set(persons[0]!.id);
      await this.load();
    } catch (error) { this.fail(error); this.loading.set(false); }
  }

  protected async choose(id: number): Promise<void> { this.personId.set(id); this.status.set(null); this.events.set([]); await this.load(); }

  protected async load(): Promise<void> {
    const id = this.personId();
    if (id === null) return;
    this.loading.set(true); this.error.set(null);
    try {
      const [status, events] = await Promise.all([this.api.homeStatus(id), this.api.recentEvents(id)]);
      this.status.set(status);
      this.events.set(uniqueEvents(events));
      this.checkedAt.set(new Date());
    } catch (error) { this.fail(error); }
    finally { this.loading.set(false); }
  }

  protected deviceOf(event: HomeEvent): string | null { return event.deviceId == null ? null : this.deviceNames().get(event.deviceId) ?? `Dispositivo ${event.deviceId}`; }
  protected when(value: string | Date | null | undefined): string { return value ? timeFormat.format(new Date(value)) : 'sin registro'; }

  private fail(error: unknown): void {
    const status = (error as { status?: number }).status;
    this.error.set(status === 404 ? 'Esta persona aún no tiene un hogar con equipos instalados.'
      : status === 503 ? 'El estado del hogar no se pudo leer en este momento. Vuelve a intentarlo en unos segundos.'
      : error instanceof Error ? error.message : 'No se pudo consultar el estado del hogar.');
  }
}

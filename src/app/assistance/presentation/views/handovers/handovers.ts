import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { limaToday } from '../../../../operations/domain/technical-order.entity';
import { CareShift } from '../../../domain/care.entity';
import { AssistedPerson, personName } from '../../../domain/home-status.entity';
import { canEscalate, Handover, handoverStatusLabel, isOpen, linesOf, roleIn } from '../../../domain/handover.entity';
import { AssistanceApi } from '../../../infrastructure/assistance.api';

const addDays = (date: string, days: number) => { const value = new Date(`${date}T00:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return value.toISOString().slice(0, 10); };
const timeFormat = new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Lima' });

/** Request, accept, decline, substitute and escalate shift handovers (US-27). */
@Component({ selector: 'app-handovers', imports: [FormsModule], templateUrl: './handovers.html', styleUrl: './handovers.css' })
export class Handovers implements OnInit {
  private readonly api = inject(AssistanceApi);
  protected readonly handovers = signal<Handover[]>([]);
  protected readonly shifts = signal<CareShift[]>([]);
  protected readonly persons = signal<AssistedPerson[]>([]);
  protected readonly personId = signal<number | null>(null);
  private readonly caregivers = signal<{ id: number; assistedPersonId: number; fullName: string | null }[]>([]);
  /** My caregiver record for the chosen person only: a caregiver of two persons has one record each. */
  protected readonly me = computed(() => this.caregivers().filter(caregiver => caregiver.assistedPersonId === this.personId()));
  protected readonly personName = personName;
  protected readonly loading = signal(true);
  protected readonly busy = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly done = signal<string | null>(null);
  protected readonly now = signal(new Date());
  protected readonly statusLabel = handoverStatusLabel;

  protected readonly fromShiftId = signal('');
  protected readonly toShiftId = signal('');
  protected readonly attended = signal('');
  protected readonly pending = signal('');

  private readonly myIds = computed(() => this.me().map(caregiver => caregiver.id));
  /** My shifts that have not ended: the ones I can hand over. */
  protected readonly myShifts = computed(() => this.shifts()
    .filter(shift => this.myIds().includes(Number(shift.caregiverId)) && new Date(shift.endsAt) > this.now()));
  /** Shifts of other caregivers starting after the chosen one. */
  protected readonly nextShifts = computed(() => {
    const from = this.shifts().find(shift => shift.id === this.fromShiftId());
    return from ? this.shifts().filter(shift => shift.id !== from.id && !this.myIds().includes(Number(shift.caregiverId)) && shift.startsAt >= from.startsAt) : [];
  });
  /** Open ones first, then the newest. */
  protected readonly sorted = computed(() => [...this.handovers()].sort((a, b) =>
    Number(isOpen(b)) - Number(isOpen(a)) || (b.requestedAt ?? '').localeCompare(a.requestedAt ?? '')));

  ngOnInit(): void { void this.initialize(); }

  private async initialize(): Promise<void> {
    try {
      const [persons, caregivers] = await Promise.all([this.api.assistedPersons(), this.api.myCaregivers()]);
      this.persons.set(persons); this.caregivers.set(caregivers);
      this.personId.set(persons[0]?.id ?? null);
    } catch (error) { this.fail(error); }
    await this.load();
  }

  protected async choose(id: number): Promise<void> { this.personId.set(id); this.chooseFrom(''); this.done.set(null); await this.load(); }

  protected async load(): Promise<void> {
    const personId = this.personId();
    if (personId === null) { this.loading.set(false); return; }
    this.loading.set(true); this.error.set(null); this.now.set(new Date());
    try {
      const today = limaToday();
      const [handovers, shifts] = await Promise.all([this.api.handovers(personId), this.api.shifts(addDays(today, -7), addDays(today, 14), personId)]);
      this.handovers.set(handovers); this.shifts.set(shifts);
    } catch (error) { this.fail(error); }
    finally { this.loading.set(false); }
  }

  protected chooseFrom(id: string): void { this.fromShiftId.set(id); this.toShiftId.set(''); }

  protected async request(): Promise<void> {
    if (!this.fromShiftId() || !this.toShiftId()) return;
    await this.run('request', async () => {
      await this.api.requestHandover(this.fromShiftId(), this.toShiftId(), linesOf(this.attended()), linesOf(this.pending()));
      this.fromShiftId.set(''); this.toShiftId.set(''); this.attended.set(''); this.pending.set('');
    }, 'Relevo solicitado. Sigues como responsable hasta que el siguiente cuidador lo acepte.');
  }

  protected answer(handover: Handover, accept: boolean): Promise<void> {
    const actor = this.me().find(caregiver => caregiver.id === Number(handover.toCaregiverId))?.id ?? null;
    return this.run(handover.id, () => this.api.answerHandover(handover.id, accept, actor, handover.attended, handover.pending),
      accept ? 'Aceptaste el relevo: ahora eres el responsable activo.' : 'Rechazaste el relevo. El cuidador actual conserva la responsabilidad.');
  }

  /** The substitute offers and accepts in one step, so the reassignment is recorded at once. */
  protected substitute(handover: Handover): Promise<void> {
    const me = this.me()[0];
    if (!me) return Promise.resolve();
    return this.run(handover.id, async () => {
      await this.api.proposeSubstitute(handover.id, me.id, me.fullName ?? 'Cuidador sustituto');
      await this.api.answerHandover(handover.id, true, me.id, handover.attended, handover.pending);
    }, 'Asumiste el turno como sustituto. Las actividades pendientes pasan a tu cargo.');
  }

  protected escalate(handover: Handover): Promise<void> {
    return this.run(handover.id, () => this.api.escalateHandover(handover.id),
      'Quedó registrado el escalamiento y el riesgo de falta de cobertura.');
  }

  protected role(handover: Handover) { return roleIn(handover, this.myIds()); }
  protected isOpen(handover: Handover) { return isOpen(handover); }
  protected canEscalate(handover: Handover) { return canEscalate(handover, this.shifts(), this.now()); }
  protected shiftText(id: string): string {
    const shift = this.shifts().find(item => item.id === id);
    return shift ? `${timeFormat.format(new Date(shift.startsAt))} a ${timeFormat.format(new Date(shift.endsAt))}` : `Turno ${id}`;
  }
  protected shiftOption(shift: CareShift): string { return `${shift.caregiverName ?? 'Cuidador'} · ${this.shiftText(shift.id)}`; }
  protected when(value: string | null): string { return value ? timeFormat.format(new Date(value)) : ''; }

  private async run(key: string, action: () => Promise<unknown>, success: string): Promise<void> {
    this.busy.set(key); this.error.set(null); this.done.set(null);
    try { await action(); this.done.set(success); await this.load(); }
    catch (error) { this.fail(error); }
    finally { this.busy.set(null); }
  }

  private fail(error: unknown): void { this.error.set(error instanceof Error ? error.message : 'No se pudo completar la acción.'); }
}

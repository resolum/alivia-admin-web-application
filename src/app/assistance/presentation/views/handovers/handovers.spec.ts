import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CareShift } from '../../../domain/care.entity';
import { Handover } from '../../../domain/handover.entity';
import { AssistanceApi } from '../../../infrastructure/assistance.api';
import { Handovers } from './handovers';

const handover = (overrides: Partial<Handover> = {}): Handover => ({
  id: '4', fromShiftId: '10', toShiftId: '11', fromCaregiverId: '5', fromCaregiverName: 'Ana', toCaregiverId: '6', toCaregiverName: 'Luis',
  status: 'pending', requestedAt: '2026-11-21T10:00:00Z', respondedAt: null, escalatedAt: null, attended: ['Almuerzo'], pending: ['Pastilla 14:00'], substitute: false, ...overrides,
});
const shift = (id: string, caregiverId: string, startsAt: string, endsAt: string): CareShift => ({ id, caregiverId, caregiverName: caregiverId === '5' ? 'Ana' : 'Luis', startsAt, endsAt, notes: null });
const past = shift('10', '5', '2000-01-01T08:00:00Z', '2000-01-01T16:00:00Z');

function setup(me: { id: number; fullName: string }[], handovers: Handover[], shifts: CareShift[] = [past]) {
  // A record of another person must never be used to act on this one's handovers.
  const records = [...me.map(caregiver => ({ ...caregiver, assistedPersonId: 3 })), { id: 99, fullName: 'Otra red', assistedPersonId: 4 }];
  const api = {
    assistedPersons: vi.fn().mockResolvedValue([{ id: 3, firstName: 'Rosa', lastName: null }, { id: 4, firstName: 'Juan', lastName: null }]),
    handovers: vi.fn().mockResolvedValue(handovers), shifts: vi.fn().mockResolvedValue(shifts), myCaregivers: vi.fn().mockResolvedValue(records),
    answerHandover: vi.fn().mockResolvedValue({}), proposeSubstitute: vi.fn().mockResolvedValue({}), escalateHandover: vi.fn().mockResolvedValue({}), requestHandover: vi.fn().mockResolvedValue({}),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AssistanceApi, useValue: api }] });
  const fixture = TestBed.createComponent(Handovers);
  return { fixture, element: fixture.nativeElement as HTMLElement, api };
}
async function settle(fixture: ComponentFixture<Handovers>) { fixture.detectChanges(); await new Promise(resolve => setTimeout(resolve)); fixture.detectChanges(); }
const button = (element: HTMLElement, text: string) => [...element.querySelectorAll('button')].find(item => item.textContent?.includes(text));

describe('Handovers', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('lets the incoming caregiver accept with the summary of attended and pending tasks', async () => {
    const { fixture, element, api } = setup([{ id: 6, fullName: 'Luis' }], [handover()]);
    await settle(fixture);
    expect(element.querySelector('.summary')?.textContent).toContain('Pastilla 14:00');
    expect(element.querySelector('.keeps')?.textContent).toContain('Ana conserva la responsabilidad');
    button(element, 'Aceptar relevo')!.click();
    await settle(fixture);
    expect(api.answerHandover).toHaveBeenCalledWith('4', true, 6, ['Almuerzo'], ['Pastilla 14:00']);
    expect(element.querySelector('[role=status]')?.textContent).toContain('responsable activo');
  });

  it('lets another caregiver take the shift as a substitute in one step', async () => {
    const { fixture, element, api } = setup([{ id: 8, fullName: 'Rosa' }], [handover({ status: 'declined' })]);
    await settle(fixture);
    expect(button(element, 'Aceptar relevo')).toBeUndefined();
    button(element, 'Tomar el turno como sustituto')!.click();
    await settle(fixture);
    expect(api.proposeSubstitute).toHaveBeenCalledWith('4', 8, 'Rosa');
    expect(api.answerHandover).toHaveBeenCalledWith('4', true, 8, ['Almuerzo'], ['Pastilla 14:00']);
  });

  it('offers to escalate once the outgoing shift ended and shows the recorded escalation', async () => {
    const { fixture, element, api } = setup([{ id: 5, fullName: 'Ana' }], [handover()]);
    await settle(fixture);
    button(element, 'Escalar al cuidador principal')!.click();
    await settle(fixture);
    expect(api.escalateHandover).toHaveBeenCalledWith('4');
    TestBed.resetTestingModule();
    const escalated = setup([{ id: 5, fullName: 'Ana' }], [handover({ escalatedAt: '2000-01-01T17:00:00Z' })]);
    await settle(escalated.fixture);
    expect(escalated.element.querySelector('.escalated')?.textContent).toContain('riesgo de falta de cobertura');
    expect(button(escalated.element, 'Escalar')).toBeUndefined();
  });

  it('requests a handover from one of my coming shifts to the next caregiver', async () => {
    const mine = shift('20', '5', '2999-01-01T08:00:00Z', '2999-01-01T16:00:00Z');
    const next = shift('21', '6', '2999-01-01T16:00:00Z', '2999-01-02T00:00:00Z');
    const { fixture, element, api } = setup([{ id: 5, fullName: 'Ana' }], [], [mine, next]);
    await settle(fixture);
    expect(element.querySelector('.empty')?.textContent).toContain('Aún no hay relevos');
    expect(api.handovers).toHaveBeenCalledWith(3);
    const [, from, to] = [...element.querySelectorAll('select')];
    from!.value = '20'; from!.dispatchEvent(new Event('change')); fixture.detectChanges();
    to!.value = '21'; to!.dispatchEvent(new Event('change'));
    const [attended] = [...element.querySelectorAll('textarea')];
    attended!.value = 'Almuerzo\nBaño'; attended!.dispatchEvent(new Event('input'));
    await settle(fixture);
    button(element, 'Solicitar relevo')!.click();
    await settle(fixture);
    expect(api.requestHandover).toHaveBeenCalledWith('20', '21', ['Almuerzo', 'Baño'], []);
  });
});

import { CareShift } from './care.entity';
import { canEscalate, Handover, linesOf, roleIn } from './handover.entity';

const handover = (overrides: Partial<Handover> = {}): Handover => ({
  id: '1', fromShiftId: '10', toShiftId: '11', fromCaregiverId: '5', fromCaregiverName: 'Ana', toCaregiverId: '6', toCaregiverName: 'Luis',
  status: 'pending', requestedAt: '2026-11-21T10:00:00Z', respondedAt: null, escalatedAt: null, attended: [], pending: [], substitute: false, ...overrides,
});
const shift: CareShift = { id: '10', caregiverId: '5', caregiverName: 'Ana', startsAt: '2026-11-21T08:00:00Z', endsAt: '2026-11-21T16:00:00Z', notes: null };

describe('handover entity', () => {
  it('splits tasks by line', () => expect(linesOf(' a \n\n b')).toEqual(['a', 'b']));

  it('escalates an open handover only once the outgoing shift ended', () => {
    expect(canEscalate(handover(), [shift], new Date('2026-11-21T15:00:00Z'))).toBe(false);
    expect(canEscalate(handover(), [shift], new Date('2026-11-21T16:00:00Z'))).toBe(true);
    expect(canEscalate(handover({ status: 'declined' }), [shift], new Date('2026-11-21T17:00:00Z'))).toBe(true);
    expect(canEscalate(handover({ status: 'accepted' }), [shift], new Date('2026-11-21T17:00:00Z'))).toBe(false);
    expect(canEscalate(handover({ escalatedAt: '2026-11-21T16:30:00Z' }), [shift], new Date('2026-11-21T17:00:00Z'))).toBe(false);
  });

  it('tells the incoming, outgoing and other caregivers apart', () => {
    expect(roleIn(handover(), [6])).toBe('incoming');
    expect(roleIn(handover(), [5])).toBe('outgoing');
    expect(roleIn(handover(), [9])).toBe('other');
  });
});

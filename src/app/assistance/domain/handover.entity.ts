import { CareShift } from './care.entity';

export type HandoverStatus = 'pending' | 'declined' | 'accepted' | 'reassigned';

/** A shift handover as GET /handovers returns it; ids are strings and the status lowercase. */
export interface Handover {
  id: string;
  fromShiftId: string;
  toShiftId: string;
  fromCaregiverId: string;
  fromCaregiverName: string | null;
  toCaregiverId: string;
  toCaregiverName: string | null;
  status: HandoverStatus;
  requestedAt: string | null;
  respondedAt: string | null;
  escalatedAt: string | null;
  attended: string[];
  pending: string[];
  substitute: boolean;
}

export const handoverStatusLabel: Record<HandoverStatus, string> = {
  pending: 'Esperando respuesta', declined: 'Rechazado', accepted: 'Aceptado', reassigned: 'Reasignado',
};

/** One task per line, blank lines dropped. */
export const linesOf = (text: string) => text.split('\n').map(line => line.trim()).filter(Boolean);

/** Waiting or declined: nobody took the next shift yet, so the outgoing caregiver stays responsible. */
export const isOpen = (handover: Handover) => handover.status === 'pending' || handover.status === 'declined';

/** Once the outgoing shift ended without a confirmed replacement, the lack of coverage can be escalated. */
export function canEscalate(handover: Handover, shifts: readonly CareShift[], now: Date): boolean {
  if (!isOpen(handover) || handover.escalatedAt) return false;
  const from = shifts.find(shift => shift.id === handover.fromShiftId);
  return !!from && new Date(from.endsAt) <= now;
}

/** Only the incoming caregiver answers; someone else of the care network may offer to substitute. */
export function roleIn(handover: Handover, myCaregiverIds: readonly number[]): 'incoming' | 'outgoing' | 'other' {
  if (myCaregiverIds.includes(Number(handover.toCaregiverId))) return 'incoming';
  if (myCaregiverIds.includes(Number(handover.fromCaregiverId))) return 'outgoing';
  return 'other';
}

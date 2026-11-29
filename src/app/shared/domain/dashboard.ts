import { Contract, ContractPage } from '../../hcm/domain/contract.entity';
import { Employee } from '../../hcm/domain/employee.entity';
import { stageOf, TechnicalOrder } from '../../operations/domain/technical-order.entity';

/** "Buenos días" from 05:00, "Buenas tardes" from noon and "Buenas noches" from 19:00 until dawn, on Lima's clock. */
export function greeting(now = new Date()): string {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'America/Lima' }).format(now));
  return hour >= 5 && hour < 12 ? 'Buenos días' : hour >= 12 && hour < 19 ? 'Buenas tardes' : 'Buenas noches';
}

/** Orders still to finish, and today's visits by start time. */
export function ordersSummary(orders: readonly TechnicalOrder[], today: string) {
  const open = orders.filter(order => !['COMPLETED', 'CANCELED'].includes(stageOf(order)));
  return {
    active: open.length,
    inProgress: open.filter(order => stageOf(order) === 'IN_PROGRESS').length,
    unassigned: open.filter(order => stageOf(order) === 'PENDING').length,
    today: orders.filter(order => order.date === today && stageOf(order) !== 'CANCELED').sort((a, b) => a.startTime.localeCompare(b.startTime)),
  };
}

/** Days ahead in which an active contract counts as about to expire. */
export const EXPIRING_DAYS = 30;

/**
 * Active staff, how many lack a schedule or a current contract, and the contracts about to expire.
 * withoutContract is null when the page did not bring every contract: a partial count would be wrong.
 */
export function staffSummary(employees: readonly Employee[], contracts: ContractPage, withSchedule: number, today: string) {
  const active = employees.filter(employee => employee.status === 'ACTIVE');
  const complete = contracts.content.length >= contracts.totalElements;
  const current = contracts.content.filter(contract => contract.status === 'ACTIVE');
  const limit = addDays(today, EXPIRING_DAYS);
  return {
    active: active.length,
    withoutSchedule: Math.max(active.length - withSchedule, 0),
    withoutContract: complete ? active.filter(employee => !current.some(contract => contract.employeeId === employee.id)).length : null,
    expiring: complete ? current.filter(contract => expiresBetween(contract, today, limit)).length : null,
  };
}

const expiresBetween = (contract: Pick<Contract, 'endDate'>, from: string, to: string) => !!contract.endDate && contract.endDate >= from && contract.endDate <= to;
function addDays(date: string, days: number): string { const value = new Date(`${date}T00:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return value.toISOString().slice(0, 10); }

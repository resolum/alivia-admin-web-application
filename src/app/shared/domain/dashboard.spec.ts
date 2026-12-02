import { Contract } from '../../hcm/domain/contract.entity';
import { Employee } from '../../hcm/domain/employee.entity';
import { TechnicalOrder } from '../../operations/domain/technical-order.entity';
import { greeting, ordersSummary, staffSummary } from './dashboard';

const order = (id: number, overrides: Partial<TechnicalOrder> = {}) => ({ id, status: 'SCHEDULED', date: '2026-11-28', startTime: '09:00', technicianId: 1, startedAt: null, ...overrides }) as TechnicalOrder;
const employee = (id: number, status = 'ACTIVE') => ({ id, status }) as Employee;
const contract = (employeeId: number, endDate: string, status = 'ACTIVE') => ({ employeeId, endDate, status }) as Contract;

describe('dashboard', () => {
  it('greets by the hour in Lima', () => {
    expect(greeting(new Date('2026-11-28T13:00:00Z'))).toBe('Buenos días');
    expect(greeting(new Date('2026-11-28T20:00:00Z'))).toBe('Buenas tardes');
    expect(greeting(new Date('2026-11-29T02:00:00Z'))).toBe('Buenas noches');
    expect(greeting(new Date('2026-11-29T05:14:00Z'))).toBe('Buenas noches');
  });

  it('counts the open orders and lists today by start time', () => {
    const summary = ordersSummary([
      order(1, { startTime: '14:00' }), order(2, { technicianId: null, startTime: '11:00' }), order(3, { startedAt: '2026-11-28T09:05:00Z' }),
      order(4, { status: 'COMPLETED' }), order(5, { date: '2026-11-29' }), order(6, { status: 'CANCELED' }),
    ], '2026-11-28');
    expect(summary).toMatchObject({ active: 4, inProgress: 1, unassigned: 1 });
    expect(summary.today.map(item => item.id)).toEqual([3, 4, 2, 1]);
  });

  it('counts the staff without schedule or contract and the contracts about to expire', () => {
    const contracts = [contract(1, '2026-12-10'), contract(2, '2027-06-01'), contract(3, '2026-12-01', 'EXPIRED')];
    expect(staffSummary([employee(1), employee(2), employee(3), employee(4, 'TERMINATED')], { content: contracts, totalElements: 3 } as never, 1, '2026-11-28'))
      .toEqual({ active: 3, withoutSchedule: 2, withoutContract: 1, expiring: 1 });
  });

  it('does not count contracts it could not read completely', () => {
    const summary = staffSummary([employee(1)], { content: [contract(1, '2026-12-10')], totalElements: 250 } as never, 1, '2026-11-28');
    expect(summary.withoutContract).toBeNull();
    expect(summary.expiring).toBeNull();
  });
});

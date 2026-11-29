import { currenciesOf, delta, hiringsByState, hiringState, periodError, periodOf, previousPeriod, shares, sum } from './metric.entity';

describe('metric entity', () => {
  it('turns Lima dates into UTC instants with the end excluded', () => {
    expect(periodOf('2026-11-01', '2026-11-30')).toEqual({ from: '2026-11-01T05:00:00.000Z', to: '2026-12-01T05:00:00.000Z' });
  });

  it('rejects an inverted or too long period', () => {
    expect(periodError('2026-11-02', '2026-11-01')).toContain('posterior');
    expect(periodError('2025-01-01', '2026-01-02')).toContain('366');
    expect(periodError('2025-01-01', '2026-01-01')).toBeNull();
    expect(periodError('', '2026-01-01')).not.toBeNull();
  });

  it('finds the period of the same length just before', () => {
    expect(previousPeriod('2026-11-01', '2026-11-30')).toEqual({ from: '2026-10-02', to: '2026-10-31' });
  });

  it('measures a change, without a percent when there was nothing before', () => {
    expect(delta(15, 10)).toEqual({ diff: 5, percent: 50 });
    expect(delta(3, 0)).toEqual({ diff: 3, percent: null });
    expect(delta(0, 4)).toEqual({ diff: -4, percent: -100 });
  });

  it('keeps every currency apart', () => {
    expect(currenciesOf({ PEN: 10 }, { USD: 5, PEN: 1 })).toEqual(['PEN', 'USD']);
  });

  it('classifies hiring processes and counts the ones of the period and plan', () => {
    expect(hiringState({ stage: 'COMPLETED', paymentStatus: 'SUCCEEDED' })).toBe('COMPLETED');
    expect(hiringState({ stage: 'REQUEST_AND_PAYMENT', paymentStatus: 'CANCELED' })).toBe('CANCELED');
    expect(hiringState({ stage: 'INSTALLATION', paymentStatus: 'PREAUTHORIZED' })).toBe('PENDING');
    const requests = [
      { stage: 'COMPLETED', paymentStatus: 'SUCCEEDED', updatedAt: '2026-11-10T12:00:00Z', planCode: 'MINIMUM' },
      { stage: 'REQUEST_AND_PAYMENT', paymentStatus: 'FAILED', updatedAt: '2026-11-11T12:00:00Z', planCode: 'CUSTOM' },
      { stage: 'REQUEST_AND_PAYMENT', paymentStatus: null, updatedAt: '2026-12-01T05:00:00Z', planCode: 'MINIMUM' },
    ] as const;
    const period = periodOf('2026-11-01', '2026-11-30');
    expect(hiringsByState(requests, period, null)).toEqual({ COMPLETED: 1, PENDING: 0, CANCELED: 1 });
    expect(hiringsByState(requests, period, 'MINIMUM')).toEqual({ COMPLETED: 1, PENDING: 0, CANCELED: 0 });
  });

  it('sums counts and gives each its share, largest first', () => {
    expect(sum(null)).toBe(0);
    expect(shares({ ACTIVE: 3, CANCELED: 1 }, { ACTIVE: 'Activas' })).toEqual([
      { key: 'ACTIVE', label: 'Activas', value: 3, share: .75 }, { key: 'CANCELED', label: 'CANCELED', value: 1, share: .25 },
    ]);
  });
});

import { eventTone, eventTypeText, HomeDevice, HomeEvent, stateText, synced, uniqueEvents } from './home-status.entity';

const event = (eventId: string, overrides: Partial<HomeEvent> = {}): HomeEvent => ({ eventId, type: 'COMMAND_RESULT', occurredAt: '2026-11-21T10:00:00Z', ...overrides });

describe('home status entity', () => {
  it('shows an event re-sent after reconnecting once, newest first', () => {
    const events = uniqueEvents([event('a'), event('b', { occurredAt: '2026-11-21T11:00:00Z' }), event('a', { origin: 'SYNCED' })]);
    expect(events.map(item => item.eventId)).toEqual(['b', 'a']);
    expect(synced(events[1]!)).toBe(true);
  });

  it('marks help requests and failures as danger and disconnections as warning', () => {
    expect(eventTone(event('h', { type: 'HELP_REQUESTED' }))).toBe('danger');
    expect(eventTone(event('f', { result: 'FAILED_TIMEOUT' }))).toBe('danger');
    expect(eventTone(event('d', { type: 'EDGE_DISCONNECTED' }))).toBe('warning');
    expect(eventTone(event('o'))).toBe('neutral');
  });

  it('translates known types and keeps unknown ones readable', () => {
    expect(eventTypeText('EDGE_DISCONNECTED')).toBe('Vivienda sin conexión');
    expect(eventTypeText('DOOR_FORCED')).toBe('door forced');
  });

  it('gives no state to a device that never reported', () => {
    const device: HomeDevice = { deviceId: 1, alias: 'Luz', type: 'LIGHT', roomKey: null, connectionStatus: 'CONNECTED', currentState: 'on', stale: false };
    expect(stateText(device)).toBe('Encendida');
    expect(stateText({ ...device, connectionStatus: 'UNKNOWN' })).toBeNull();
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HomeStatus as Status } from '../../../domain/home-status.entity';
import { AssistanceApi, AssistanceApiError } from '../../../infrastructure/assistance.api';
import { HomeStatus } from './home-status';

const status = (overrides: Partial<Status> = {}): Status => ({
  personId: 3, edgeLink: 'ONLINE', lastUpdatedAt: '2026-11-21T15:00:00Z', mayHavePendingEvents: false,
  devices: [{ deviceId: 1, alias: 'Luz sala', type: 'LIGHT', roomKey: 'sala', connectionStatus: 'CONNECTED', currentState: 'ON', lastUpdatedAt: '2026-11-21T15:00:00Z', stale: false }],
  edges: [{ edgeId: 9, kind: 'ACTUATOR', link: 'ONLINE' }], ...overrides,
});

function setup(api: Partial<Record<keyof AssistanceApi, ReturnType<typeof vi.fn>>>) {
  TestBed.configureTestingModule({ providers: [{ provide: AssistanceApi, useValue: { assistedPersons: vi.fn().mockResolvedValue([{ id: 3, firstName: 'Rosa', lastName: 'Quispe' }]), ...api } }] });
  const fixture = TestBed.createComponent(HomeStatus);
  return { fixture, element: fixture.nativeElement as HTMLElement };
}
async function settle(fixture: ComponentFixture<HomeStatus>) { fixture.detectChanges(); await new Promise(resolve => setTimeout(resolve)); fixture.detectChanges(); }

describe('HomeStatus', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('shows the last state of each device and the recent events with their device', async () => {
    const events = [{ eventId: 'e1', type: 'COMMAND_RESULT', result: 'SUCCESS', action: 'on', deviceId: 1, occurredAt: '2026-11-21T14:00:00Z' }];
    const { fixture, element } = setup({ homeStatus: vi.fn().mockResolvedValue(status()), recentEvents: vi.fn().mockResolvedValue(events) });
    await settle(fixture);
    expect(element.querySelector('.link')?.textContent).toContain('Vivienda en línea');
    expect(element.querySelector('.devices')?.textContent).toContain('Encendida');
    expect(element.querySelector('.events')?.textContent).toContain('Resultado de orden: Encender');
    expect(element.querySelector('.events')?.textContent).toContain('Luz sala');
  });

  it('warns that the home is offline with pending events and shows synced events once', async () => {
    const offline = status({ edgeLink: 'OFFLINE', offlineSince: '2026-11-21T12:00:00Z', mayHavePendingEvents: true, devices: [{ ...status().devices[0]!, stale: true }] });
    const event = { eventId: 'e1', type: 'COMMAND_RESULT', origin: 'SYNCED', occurredAt: '2026-11-21T12:30:00Z' };
    const { fixture, element } = setup({ homeStatus: vi.fn().mockResolvedValue(offline), recentEvents: vi.fn().mockResolvedValue([event, event]) });
    await settle(fixture);
    const banner = element.querySelector('.link')?.textContent ?? '';
    expect(banner).toContain('Vivienda sin conexión');
    expect(banner).toContain('Pueden existir eventos pendientes');
    expect(element.querySelector('.devices')?.textContent).toContain('Último estado conocido');
    expect(element.querySelectorAll('.events li')).toHaveLength(1);
    expect(element.querySelector('.sync-result')?.textContent).toContain('1 evento ocurrido sin Internet');
  });

  it('explains a person without a home', async () => {
    const { fixture, element } = setup({ homeStatus: vi.fn().mockRejectedValue(new AssistanceApiError('x', 404)), recentEvents: vi.fn().mockResolvedValue([]) });
    await settle(fixture);
    expect(element.querySelector('[role=alert]')?.textContent).toContain('aún no tiene un hogar');
  });

  it('says when the user has nobody to supervise', async () => {
    const { fixture, element } = setup({ assistedPersons: vi.fn().mockResolvedValue([]) });
    await settle(fixture);
    expect(element.querySelector('.empty')?.textContent).toContain('No tienes personas asistidas');
  });
});

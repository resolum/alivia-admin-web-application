export type Link = 'ONLINE' | 'OFFLINE' | 'UNKNOWN';

/** An assisted person the signed-in user cares for (GET /assisted-persons). */
export interface AssistedPerson { id: number; firstName: string | null; lastName: string | null; householdId: number | null; }

/** One device of the home with its last known state (GET /assisted-persons/{id}/devices/status). */
export interface HomeDevice {
  deviceId: number;
  alias: string | null;
  type: string | null;
  roomKey: string | null;
  connectionStatus: string;
  operationalStatus?: string;
  currentState?: string;
  batteryPct?: number;
  lastUpdatedAt?: string;
  faults?: string[];
  /** The edge is not heard: this is the last state it confirmed, not proof the device is off. */
  stale: boolean;
}

export interface HomeEdge { edgeId: number; kind: 'MICROPHONE' | 'ACTUATOR'; link: Link; lastReportAt?: string; offlineSince?: string; }

export interface HomeStatus {
  personId: number;
  householdId?: number;
  edgeLink: Link;
  offlineSince?: string;
  lastUpdatedAt?: string;
  mayHavePendingEvents: boolean;
  devices: HomeDevice[];
  edges: HomeEdge[];
}

/** One event of the home (GET /assisted-persons/{id}/events/recent), newest first. */
export interface HomeEvent {
  eventId: string;
  type: string;
  severity?: string;
  result?: string;
  origin?: string;
  deviceId?: number;
  occurredAt: string;
  receivedAt?: string;
  action?: string;
  detail?: string;
}

export const personName = (person: AssistedPerson) => [person.firstName, person.lastName].filter(Boolean).join(' ') || `Persona ${person.id}`;

export const linkLabel: Record<Link, string> = { ONLINE: 'En línea', OFFLINE: 'Sin conexión', UNKNOWN: 'Sin reportes aún' };
export const edgeKindLabel: Record<HomeEdge['kind'], string> = { MICROPHONE: 'Edge de voz', ACTUATOR: 'Edge de actuadores' };

const deviceTypeLabel: Record<string, string> = { LIGHT: 'Luz', DOOR: 'Puerta', WINDOW: 'Ventana', CURTAIN: 'Cortina', MICROPHONE: 'Micrófono' };
export const deviceType = (type: string | null) => (type && deviceTypeLabel[type]) ?? type ?? 'Dispositivo';

const stateLabel: Record<string, string> = { ON: 'Encendida', OFF: 'Apagada', OPEN: 'Abierta', CLOSED: 'Cerrada', CLOSE: 'Cerrada' };
/** "Encendida", or the raw state when the edge sends one we do not translate; null when it never reported. */
export const stateText = (device: HomeDevice) => device.connectionStatus === 'UNKNOWN' ? null : device.currentState ? stateLabel[device.currentState.toUpperCase()] ?? device.currentState : null;

const eventTypeLabel: Record<string, string> = {
  COMMAND_REQUESTED: 'Orden pedida', COMMAND_RESULT: 'Resultado de orden', COMMAND_REJECTED: 'Orden rechazada',
  DEVICE_STATE_CHANGED: 'Cambio de estado', DEVICE_RECOVERED: 'Dispositivo recuperado', LOW_BATTERY: 'Batería baja',
  DEVICE_FAILURE: 'Falla de dispositivo', HELP_REQUESTED: 'Pedido de ayuda', EDGE_DISCONNECTED: 'Vivienda sin conexión',
  EDGE_RECONNECTED: 'Vivienda reconectada', DEVICE_DISCONNECTED: 'Dispositivo sin conexión',
};
/** The backend's event type in Spanish; an unknown one is shown readable ("DOOR_FORCED" reads "door forced"). */
export const eventTypeText = (type: string) => eventTypeLabel[type] ?? type.toLowerCase().replaceAll('_', ' ');

const resultLabel: Record<string, string> = {
  SUCCESS: 'Exitosa', FAILED: 'Fallida', FAILED_TIMEOUT: 'Sin respuesta a tiempo', NO_CONFIRMATION: 'Sin confirmación',
  REJECTED_LOW_CONFIDENCE: 'No se entendió la orden', REJECTED_UNAUTHORIZED: 'No autorizada',
};
export const resultText = (result?: string) => result ? resultLabel[result] ?? result : null;

const actionLabel: Record<string, string> = { open: 'Abrir', close: 'Cerrar', on: 'Encender', off: 'Apagar' };
export const actionText = (action?: string) => action ? actionLabel[action.toLowerCase()] ?? action : null;

/** Alerts and failures stand out from routine actions. */
export function eventTone(event: HomeEvent): 'danger' | 'warning' | 'neutral' {
  if (event.severity === 'CRITICAL' || event.type === 'HELP_REQUESTED' || event.type === 'DEVICE_FAILURE' || event.result?.startsWith('FAILED')) return 'danger';
  if (event.severity === 'IMPORTANT' || event.type.endsWith('DISCONNECTED') || event.type === 'LOW_BATTERY' || event.result?.startsWith('REJECTED')) return 'warning';
  return 'neutral';
}

/** An event the edge re-sent after reconnecting is shown once, newest first. */
export function uniqueEvents(events: readonly HomeEvent[]): HomeEvent[] {
  return [...new Map(events.map(event => [event.eventId, event])).values()].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

/** Held in the home while it had no Internet and delivered when the connection came back. */
export const synced = (event: HomeEvent) => event.origin === 'SYNCED';

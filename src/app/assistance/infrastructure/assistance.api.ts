import { Injectable } from '@angular/core';
import { ACCESS_TOKEN_KEY, API_BASE_URL, API_PATHS } from '../../shared/infrastructure/api.config';
import { AutonomyMetrics, toAction, uniqueActions } from '../domain/autonomy-metrics.entity';
import { userIdOf } from '../../iam/domain/sign-in.command';
import { AgendaItem, CareNotification, CareShift, MedicationAdministration, OutcomeResult } from '../domain/care.entity';
import { AssistedPerson, HomeEvent, HomeStatus } from '../domain/home-status.entity';
import { Handover } from '../domain/handover.entity';

export class AssistanceApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); this.name = 'AssistanceApiError'; }
}

/** Care agenda, medication outcomes, notifications and autonomy metrics of the signed-in caregiver or relative. */
@Injectable({ providedIn: 'root' })
export class AssistanceApi {
  /** Without filters the backend resolves the agenda of the signed-in user (relative or caregiver). */
  agenda(from: string, to: string): Promise<AgendaItem[]> {
    return this.request(`${API_PATHS.careAgenda}?from=${from}&to=${to}`, 'la agenda');
  }

  /** Shifts of the user's assisted person between Lima midnights; the backend takes UTC instants. */
  /** Without personId the backend picks the first person the user cares for. */
  shifts(from: string, to: string, personId?: number): Promise<CareShift[]> {
    const start = new Date(`${from}T00:00:00-05:00`).toISOString();
    const end = new Date(`${to}T23:59:59-05:00`).toISOString();
    const path = personId === undefined ? API_PATHS.careShifts : `${API_PATHS.assistedPersons}/${personId}/shifts`;
    return this.request(`${path}?from=${encodeURIComponent(start)}&to=${encodeURIComponent(end)}`, 'los turnos');
  }

  /** Caregiver records of the signed-in user; empty for a relative. */
  async myCaregiverIds(): Promise<number[]> {
    return (await this.myCaregivers()).map(caregiver => caregiver.id);
  }

  /** Same records with the name the backend keeps, needed to offer oneself as a substitute. */
  async myCaregivers(): Promise<{ id: number; assistedPersonId: number; fullName: string | null }[]> {
    const userId = userIdOf(this.token());
    if (userId === null) return [];
    return this.request(`${API_PATHS.caregivers}/user/${userId}`, 'tu perfil de cuidador');
  }

  administration(id: string): Promise<MedicationAdministration> {
    return this.request(`${API_PATHS.medicationAdministrations}/${encodeURIComponent(id)}`, 'la administración');
  }

  /** 409 when the dose already has a final outcome; 403 when the user may not record it. */
  recordOutcome(id: string, result: OutcomeResult, reason: string | null): Promise<MedicationAdministration> {
    return this.request(`${API_PATHS.medicationAdministrations}/${encodeURIComponent(id)}/outcomes`, 'el resultado',
      { method: 'POST', body: JSON.stringify({ result, reason }) });
  }

  notifications(): Promise<CareNotification[]> {
    return this.request(API_PATHS.notifications, 'tus avisos');
  }

  async autonomyMetrics(from: string, to: string): Promise<AutonomyMetrics> {
    const metrics = await this.request<AutonomyMetrics>(`${API_PATHS.autonomyMetrics}?from=${from}&to=${to}`, 'las métricas de autonomía');
    return { ...metrics, actions: uniqueActions((metrics.actions ?? []).map(toAction)) };
  }

  /** Persons the signed-in user cares for or is a relative of. */
  assistedPersons(): Promise<AssistedPerson[]> {
    return this.request(API_PATHS.assistedPersons, 'las personas asistidas');
  }

  /** Last known state of the home's devices and edges; 404 while the person has no home yet. */
  homeStatus(personId: number): Promise<HomeStatus> {
    return this.request(`${API_PATHS.assistedPersons}/${personId}/devices/status`, 'el estado del hogar');
  }

  /** Newest first; the backend caps limit at 100. */
  async recentEvents(personId: number, limit = 50): Promise<HomeEvent[]> {
    const page = await this.request<{ items: HomeEvent[] }>(`${API_PATHS.assistedPersons}/${personId}/events/recent?limit=${limit}`, 'los eventos recientes');
    return page.items ?? [];
  }

  handovers(personId: number): Promise<Handover[]> {
    return this.request(`${API_PATHS.assistedPersons}/${personId}/handovers`, 'los relevos');
  }

  requestHandover(fromShiftId: string, toShiftId: string, attended: string[], pending: string[]): Promise<Handover> {
    return this.change(`${API_PATHS.handovers}/request`, { fromShiftId, toShiftId, attended, pending });
  }

  /** actorId is the caregiver id of whoever answers; the backend rejects it when it is not the incoming caregiver. */
  answerHandover(id: string, accept: boolean, actorId: number | null, attended: string[], pending: string[]): Promise<Handover> {
    return this.change(`${API_PATHS.handovers}/${encodeURIComponent(id)}/answer`, { accept, actorId: actorId === null ? null : String(actorId), attended, pending });
  }

  proposeSubstitute(id: string, substituteCaregiverId: number, substituteCaregiverName: string | null): Promise<Handover> {
    return this.change(`${API_PATHS.handovers}/${encodeURIComponent(id)}/substitute`,
      { substituteCaregiverId: String(substituteCaregiverId), substituteCaregiverName, actorId: String(substituteCaregiverId) });
  }

  escalateHandover(id: string): Promise<Handover> {
    return this.change(`${API_PATHS.handovers}/${encodeURIComponent(id)}/escalate`, {});
  }

  private change<T>(path: string, body: object): Promise<T> {
    return this.request(path, 'el relevo', { method: 'POST', body: JSON.stringify(body) }, HANDOVER_MESSAGES);
  }

  private async request<T>(path: string, what: string, init: RequestInit = {}, messages: Partial<Record<number, string>> = {}): Promise<T> {
    const headers = new Headers({ Accept: 'application/json' });
    if (init.body) headers.set('Content-Type', 'application/json');
    const token = this.token();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    let response: Response;
    try { response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers }); }
    catch { throw new AssistanceApiError('Sin conexión con Alivia. Revisa tu red; lo intentaremos de nuevo al reconectar.', 0); }
    if (!response.ok) throw new AssistanceApiError(messages[response.status] ?? messageOf(response.status, what, !!init.method), response.status);
    return await response.json() as T;
  }

  private token(): string | null {
    return typeof window === 'undefined' ? null : window.sessionStorage.getItem(ACCESS_TOKEN_KEY) ?? window.localStorage.getItem(ACCESS_TOKEN_KEY);
  }
}

const HANDOVER_MESSAGES: Partial<Record<number, string>> = {
  400: 'Revisa los turnos elegidos: el relevo no es válido.',
  403: 'No tienes permiso para gestionar este relevo. Nada cambió.',
  409: 'Este relevo ya fue respondido. Recarga para ver su estado.',
};

// The backend's problem `detail` is English, so each status gets its own Spanish text.
function messageOf(status: number, what: string, change: boolean): string {
  if (status === 401) return 'Tu sesión terminó. Vuelve a iniciar sesión.';
  if (status === 403) return change ? 'No tienes permiso para registrar esta administración. El historial no cambió.' : `No tienes permiso para consultar ${what}.`;
  if (status === 404) return `No encontramos ${what}.`;
  if (status === 409) return 'Esta administración ya tiene un resultado registrado.';
  return `No se pudo ${change ? 'guardar' : 'consultar'} ${what} (${status}).`;
}

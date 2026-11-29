import { Injectable } from '@angular/core';
import { ACCESS_TOKEN_KEY, API_BASE_URL, API_PATHS, currentBusinessId } from '../../shared/infrastructure/api.config';
import { userIdOf } from '../../iam/domain/sign-in.command';
import { BusinessProfile, digitsOf, ProfileForm } from '../domain/business.entity';

export class BusinessApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); this.name = 'BusinessApiError'; }
}

/** The institutional profile of the signed-in administrator's business. */
@Injectable({ providedIn: 'root' })
export class BusinessApi {
  /** Business of the session, then its profile; null when the business has no profile yet. */
  async profile(): Promise<BusinessProfile | null> {
    const business = await this.business();
    if (!business?.businessProfileId) return null;
    return this.request(`${API_PATHS.businessProfiles}/${business.businessProfileId}`, 'el perfil del negocio');
  }

  /**
   * The session's business. The administrator's token carries no businessId, so without it the business is found
   * through the administrator record of the signed-in user. Null when that user administers no business.
   */
  private async business(): Promise<{ businessProfileId: number | null } | null> {
    const businessId = currentBusinessId();
    if (businessId !== null) return this.request(`${API_PATHS.businesses}/${businessId}`, 'el negocio');
    const userId = userIdOf(this.token());
    if (userId === null) throw new BusinessApiError('Tu sesión terminó. Vuelve a iniciar sesión.', 401);
    try {
      const administrator = await this.request<{ id: number }>(`${API_PATHS.administrators}/by-user/${userId}`, 'tu registro de administrador');
      return await this.request(`${API_PATHS.businesses}/by-administrator/${administrator.id}`, 'el negocio');
    } catch (error) {
      if (error instanceof BusinessApiError && error.status === 404) return null;
      throw error;
    }
  }

  /** The backend replaces the whole profile, so every field travels, plus the logo only when there is a new one. */
  update(profile: BusinessProfile, form: ProfileForm, logo: File | null): Promise<BusinessProfile> {
    const body = new FormData();
    const fields: Record<string, string> = {
      businessName: form.businessName.trim(), legalName: form.legalName.trim(), description: form.description.trim(),
      mainActivity: form.mainActivity.trim(), emergencyPhone: digitsOf(form.businessPhone), whatsappNum: digitsOf(form.whatsappNum),
      supportEmail: form.supportEmail.trim(), slogan: form.slogan.trim(), streetAddress: form.streetAddress.trim(),
      latitude: form.latitude.trim(), longitude: form.longitude.trim(), placeId: form.placeId.trim(),
    };
    Object.entries(fields).forEach(([key, value]) => body.set(key, value));
    // The backend rejects empty hours, so they travel only when the profile has them.
    if (profile.businessHours?.periods.length) body.set('businessHours', JSON.stringify(profile.businessHours));
    if (logo) body.set('photo', logo);
    return this.request(`${API_PATHS.businessProfiles}/${profile.id}`, 'el perfil del negocio', { method: 'PUT', body });
  }

  private async request<T>(path: string, what: string, init: RequestInit = {}): Promise<T> {
    // No Content-Type: for FormData the browser writes it with the multipart boundary.
    const headers = new Headers({ Accept: 'application/json' });
    const token = this.token();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    let response: Response;
    try { response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers }); }
    catch { throw new BusinessApiError('Sin conexión con Alivia. Revisa tu red e inténtalo de nuevo.', 0); }
    if (!response.ok) throw new BusinessApiError(messageOf(response.status, what, !!init.method), response.status);
    return await response.json() as T;
  }

  private token(): string | null {
    return typeof window === 'undefined' ? null : window.sessionStorage.getItem(ACCESS_TOKEN_KEY) ?? window.localStorage.getItem(ACCESS_TOKEN_KEY);
  }
}

function messageOf(status: number, what: string, change: boolean): string {
  if (status === 401) return 'Tu sesión terminó. Vuelve a iniciar sesión.';
  if (status === 403) return change ? 'Solo el administrador del negocio puede modificar el perfil. Nada cambió.' : `No tienes permiso para consultar ${what}.`;
  if (status === 404) return `No encontramos ${what}.`;
  if (status === 400) return 'El servicio rechazó algún dato. Revisa que el teléfono y el WhatsApp sean números reales con código de país (51) y vuelve a guardar.';
  return `No se pudo ${change ? 'guardar' : 'consultar'} ${what} (${status}).`;
}

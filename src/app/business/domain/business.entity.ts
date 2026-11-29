export type Weekday = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';
export interface BusinessHours { periods: { days: Weekday[]; range: { start: string; end: string } }[]; }
export interface ProfileAddress { formattedAddress: string; latitude: number; longitude: number; placeId: string; }

/** GET /business-profiles/{id}: the institutional data of the business. Phones are digits with country code, no "+". */
export interface BusinessProfile {
  id: number;
  emailAddress: string | null;
  photoUrl: string | null;
  whatsappNum: string | null;
  ruc: string | null;
  businessName: string | null;
  legalName: string | null;
  description: string | null;
  mainActivity: string | null;
  businessPhone: string | null;
  businessHours: BusinessHours | null;
  slogan: string | null;
  supportEmail: string | null;
  address: ProfileAddress | null;
}

/** What the edit form changes. RUC and the main email are not here: the backend does not update them. */
export interface ProfileForm {
  businessName: string;
  legalName: string;
  description: string;
  mainActivity: string;
  businessPhone: string;
  whatsappNum: string;
  supportEmail: string;
  slogan: string;
  streetAddress: string;
  latitude: string;
  longitude: string;
  placeId: string;
}

export type ProfileTab = 'identity' | 'contact' | 'location' | 'clients';
export const TABS: readonly { id: ProfileTab; label: string }[] = [
  { id: 'identity', label: 'Identidad del negocio' },
  { id: 'contact', label: 'Información de contacto' },
  { id: 'location', label: 'Ubicación corporativa' },
  { id: 'clients', label: 'Información para clientes' },
];
/** The tab that shows each form field, to open it when the field has an error. */
export const FIELD_TAB: Record<keyof ProfileForm, ProfileTab> = {
  businessName: 'identity', legalName: 'identity', description: 'identity', mainActivity: 'identity',
  businessPhone: 'contact', whatsappNum: 'contact', supportEmail: 'clients', slogan: 'clients',
  streetAddress: 'location', latitude: 'location', longitude: 'location', placeId: 'location',
};

export function formOf(profile: BusinessProfile): ProfileForm {
  return {
    businessName: profile.businessName ?? '', legalName: profile.legalName ?? '', description: profile.description ?? '',
    mainActivity: profile.mainActivity ?? '', businessPhone: profile.businessPhone ?? '', whatsappNum: profile.whatsappNum ?? '',
    supportEmail: profile.supportEmail ?? '', slogan: profile.slogan ?? '', streetAddress: profile.address?.formattedAddress ?? '',
    latitude: profile.address ? String(profile.address.latitude) : '', longitude: profile.address ? String(profile.address.longitude) : '',
    placeId: profile.address?.placeId ?? '',
  };
}

/** "+51 984 123 456" → "51984123456": the form the backend accepts. A Peruvian mobile typed without code gets 51. */
export function digitsOf(phone: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  return /^9\d{8}$/.test(digits) ? `51${digits}` : digits;
}

/** "51984123456" → "+51 984 123 456"; other countries keep their digits after the "+". */
export function phoneText(phone: string | null): string | null {
  if (!phone) return null;
  const match = /^51(\d{3})(\d{3})(\d{3})$/.exec(phone);
  return match ? `+51 ${match[1]} ${match[2]} ${match[3]}` : `+${phone}`;
}

const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;
const PHONE = /^[1-9]\d{6,14}$/;

/** Spanish message per invalid field, mirroring the backend's value objects. The backend also checks each phone exists in its country plan. */
export function validate(form: ProfileForm): Partial<Record<keyof ProfileForm, string>> {
  const errors: Partial<Record<keyof ProfileForm, string>> = {};
  if (!form.businessName.trim()) errors.businessName = 'Escribe el nombre comercial.';
  if (!form.legalName.trim()) errors.legalName = 'Escribe la razón social.';
  if (!PHONE.test(digitsOf(form.businessPhone))) errors.businessPhone = 'Escribe el teléfono con código de país, por ejemplo 51 1 719 8400.';
  if (!PHONE.test(digitsOf(form.whatsappNum))) errors.whatsappNum = 'Escribe el WhatsApp con código de país, por ejemplo 51 984 123 456.';
  if (!EMAIL.test(form.supportEmail.trim())) errors.supportEmail = 'Escribe un correo válido.';
  if (!form.streetAddress.trim()) errors.streetAddress = 'Escribe la dirección.';
  const latitude = Number(form.latitude); const longitude = Number(form.longitude);
  if (!form.latitude.trim() || !Number.isFinite(latitude) || latitude < -90 || latitude > 90) errors.latitude = 'Latitud entre -90 y 90.';
  if (!form.longitude.trim() || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) errors.longitude = 'Longitud entre -180 y 180.';
  if (!form.placeId.trim()) errors.placeId = 'Copia el identificador del lugar desde Google Maps.';
  return errors;
}

/** Logo rules shown next to the upload: PNG or SVG up to 2 MB. */
export function logoError(file: File): string | null {
  if (!['image/png', 'image/svg+xml'].includes(file.type)) return 'El logotipo debe ser PNG o SVG.';
  return file.size > 2 * 1024 * 1024 ? 'El logotipo pesa más de 2 MB.' : null;
}

const DAY: Record<Weekday, string> = { MONDAY: 'Lunes', TUESDAY: 'Martes', WEDNESDAY: 'Miércoles', THURSDAY: 'Jueves', FRIDAY: 'Viernes', SATURDAY: 'Sábados', SUNDAY: 'Domingos' };
const ORDER: Weekday[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

/** "Lunes a Viernes de 08:00 a 19:00 · Sábados de 09:00 a 14:00"; consecutive days collapse into a range. */
export function hoursText(hours: BusinessHours | null): string | null {
  if (!hours?.periods.length) return null;
  return hours.periods.map(period => {
    const days = [...period.days].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    const consecutive = days.every((day, index) => index === 0 || ORDER.indexOf(day) === ORDER.indexOf(days[index - 1]!) + 1);
    const label = days.length > 2 && consecutive ? `${DAY[days[0]!]} a ${DAY[days.at(-1)!]}` : days.map(day => DAY[day]).join(', ');
    return `${label} de ${period.range.start.slice(0, 5)} a ${period.range.end.slice(0, 5)}`;
  }).join(' · ');
}

/** Map centred on the coordinates when the profile has them, otherwise on the address. */
export function mapQuery(address: ProfileAddress): string {
  return encodeURIComponent(`${address.latitude},${address.longitude}`);
}

import { BusinessProfile } from './business.entity';

/** A complete profile as the backend answers it, for specs. */
export const profile = (overrides: Partial<BusinessProfile> = {}): BusinessProfile => ({
  id: 5, emailAddress: 'contacto@alivia.pe', photoUrl: null, whatsappNum: '51984123456', ruc: '20609847123', businessName: 'Alivia',
  legalName: 'Alivia Tecnologías Asistivas S.A.C.', description: 'Teleasistencia', mainActivity: 'Servicios de teleasistencia',
  businessPhone: '5117198400', businessHours: { periods: [{ days: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'], range: { start: '08:00:00', end: '19:00:00' } }, { days: ['SATURDAY'], range: { start: '09:00:00', end: '14:00:00' } }] },
  slogan: 'Cuidado inteligente', supportEmail: 'soporte@alivia.pe',
  address: { formattedAddress: 'Av. Del Parque Norte 742, San Borja, Lima', latitude: -12.0965, longitude: -77.0034, placeId: 'ChIJ123' }, ...overrides,
});

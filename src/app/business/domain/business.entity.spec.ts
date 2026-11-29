import { digitsOf, formOf, hoursText, logoError, phoneText, validate } from './business.entity';
import { profile } from './business.fixtures';

describe('business entity', () => {
  it('writes the weekly hours the way people read them', () => {
    expect(hoursText(profile().businessHours)).toBe('Lunes a Viernes de 08:00 a 19:00 · Sábados de 09:00 a 14:00');
    expect(hoursText(null)).toBeNull();
  });

  it('keeps only digits for the backend and formats Peruvian mobiles for people', () => {
    expect(digitsOf('+51 984-123 456')).toBe('51984123456');
    expect(digitsOf('984 123 456')).toBe('51984123456');
    expect(phoneText('51984123456')).toBe('+51 984 123 456');
    expect(phoneText('5117198400')).toBe('+5117198400');
    expect(phoneText(null)).toBeNull();
  });

  it('accepts a complete form and names every field the backend would reject', () => {
    expect(validate(formOf(profile()))).toEqual({});
    const errors = validate({ ...formOf(profile()), businessName: ' ', businessPhone: '+0 12', supportEmail: 'soporte', latitude: '-95', longitude: 'x', placeId: '' });
    expect(Object.keys(errors).sort()).toEqual(['businessName', 'businessPhone', 'latitude', 'longitude', 'placeId', 'supportEmail']);
  });

  it('only takes PNG or SVG logos up to 2 MB', () => {
    expect(logoError(new File(['x'], 'logo.png', { type: 'image/png' }))).toBeNull();
    expect(logoError(new File(['x'], 'logo.jpg', { type: 'image/jpeg' }))).toContain('PNG o SVG');
    expect(logoError(new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' }))).toContain('2 MB');
  });
});

import { ACCESS_TOKEN_KEY, BUSINESS_ID_KEY } from '../../shared/infrastructure/api.config';
import { formOf } from '../domain/business.entity';
import { profile } from '../domain/business.fixtures';
import { BusinessApi } from './business.api';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('BusinessApi', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => { fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock); });
  afterEach(() => { vi.unstubAllGlobals(); sessionStorage.clear(); });
  const call = (index = 0) => ({ url: fetchMock.mock.calls[index]![0] as string, init: fetchMock.mock.calls[index]![1] as RequestInit });

  it('finds the profile through the business of the session', async () => {
    sessionStorage.setItem(BUSINESS_ID_KEY, '3');
    fetchMock.mockResolvedValueOnce(json({ businessProfileId: 5 })).mockResolvedValueOnce(json(profile()));
    expect((await new BusinessApi().profile())?.businessName).toBe('Alivia');
    expect([call(0).url, call(1).url]).toEqual(['/api/v1/businesses/3', '/api/v1/business-profiles/5']);
  });

  it('finds the business through the administrator when the session has no businessId', async () => {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, `h.${btoa(JSON.stringify({ sub: '42' }))}.s`);
    fetchMock.mockResolvedValueOnce(json({ id: 9 })).mockResolvedValueOnce(json({ businessProfileId: 5 })).mockResolvedValueOnce(json(profile()));
    expect((await new BusinessApi().profile())?.id).toBe(5);
    expect([call(0).url, call(1).url, call(2).url]).toEqual(['/api/v1/administrators/by-user/42', '/api/v1/businesses/by-administrator/9', '/api/v1/business-profiles/5']);
  });

  it('answers null when the user administers no business and asks to sign in without a session', async () => {
    const api = new BusinessApi();
    await expect(api.profile()).rejects.toMatchObject({ status: 401 });
    sessionStorage.setItem(ACCESS_TOKEN_KEY, `h.${btoa(JSON.stringify({ sub: '42' }))}.s`);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));
    expect(await api.profile()).toBeNull();
  });

  it('answers null for a business without profile', async () => {
    const api = new BusinessApi();
    sessionStorage.setItem(BUSINESS_ID_KEY, '3');
    fetchMock.mockResolvedValueOnce(json({ businessProfileId: null }));
    expect(await api.profile()).toBeNull();
  });

  it('sends the whole profile as multipart with digits-only phones, the hours as JSON and the new logo', async () => {
    fetchMock.mockResolvedValueOnce(json(profile()));
    const logo = new File(['x'], 'logo.png', { type: 'image/png' });
    await new BusinessApi().update(profile(), { ...formOf(profile()), businessPhone: '+51 1 719 8400' }, logo);
    const body = call().init.body as FormData;
    expect(call().url).toBe('/api/v1/business-profiles/5');
    expect(call().init.method).toBe('PUT');
    expect(new Headers(call().init.headers).has('Content-Type')).toBe(false);
    expect(body.get('emergencyPhone')).toBe('5117198400');
    expect(body.get('placeId')).toBe('ChIJ123');
    expect(JSON.parse(body.get('businessHours') as string).periods).toHaveLength(2);
    expect(body.get('photo')).toBeInstanceOf(File);
    expect(body.has('ruc')).toBe(false);
  });

  it('leaves the hours and the photo out when there are none', async () => {
    fetchMock.mockResolvedValueOnce(json(profile()));
    await new BusinessApi().update(profile({ businessHours: null }), formOf(profile()), null);
    const body = call().init.body as FormData;
    expect(body.has('businessHours')).toBe(false);
    expect(body.has('photo')).toBe(false);
  });
});

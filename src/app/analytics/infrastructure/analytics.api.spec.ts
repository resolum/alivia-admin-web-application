import { ACCESS_TOKEN_KEY } from '../../shared/infrastructure/api.config';
import { AnalyticsApi, AnalyticsApiError } from './analytics.api';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('AnalyticsApi', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => { fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock); });
  afterEach(() => { vi.unstubAllGlobals(); sessionStorage.clear(); });
  const url = (index = 0) => decodeURIComponent(fetchMock.mock.calls[index]![0] as string);

  it('asks for sales of a period and a plan with the session token', async () => {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, 'abc');
    fetchMock.mockResolvedValueOnce(json({ hasResults: false }));
    await new AnalyticsApi().sales('2026-11-01', '2026-11-30', 7);
    expect(url()).toBe('/api/v1/analytics/sales?from=2026-11-01T05:00:00.000Z&to=2026-12-01T05:00:00.000Z&planId=7');
    expect(new Headers((fetchMock.mock.calls[0]![1] as RequestInit).headers).get('Authorization')).toBe('Bearer abc');
  });

  it('asks for the overview without a plan', async () => {
    fetchMock.mockResolvedValueOnce(json({}));
    await new AnalyticsApi().overview('2026-11-01', '2026-11-01');
    expect(url()).toBe('/api/v1/analytics/overview?from=2026-11-01T05:00:00.000Z&to=2026-11-02T05:00:00.000Z');
  });

  it('explains a refusal and a lost connection in Spanish', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 })).mockRejectedValueOnce(new TypeError('offline'));
    const api = new AnalyticsApi();
    await expect(api.overview('2026-11-01', '2026-11-30')).rejects.toEqual(new AnalyticsApiError('Tu rol no tiene acceso a las métricas globales.', 403));
    await expect(api.sales('2026-11-01', '2026-11-30', null)).rejects.toMatchObject({ status: 0 });
  });
});

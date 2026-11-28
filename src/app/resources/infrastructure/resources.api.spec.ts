import { TestBed } from '@angular/core/testing';
import { ACCESS_TOKEN_KEY } from '../../shared/infrastructure/api.config';
import { ResourcesApi } from './resources.api';

describe('ResourcesApi', () => {
  let api: ResourcesApi;
  beforeEach(() => {
    TestBed.configureTestingModule({});
    api = TestBed.inject(ResourcesApi);
    sessionStorage.clear(); localStorage.clear();
    vi.restoreAllMocks();
  });

  it('lists and registers devices and edges with authentication', async () => {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, 'token');
    const fetchMock = vi.spyOn(window, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ content: [{ id: 1 }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ content: [{ id: 2 }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 3 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 4 }), { status: 200 }));

    expect(await api.listDevices()).toEqual([{ id: 1 }]);
    expect(await api.listEdges()).toEqual([{ id: 2, installationId: null }]);
    await api.registerDevice('Luz', 'AA:BB:CC:DD:EE:FF', 'LIGHT');
    await api.registerEdge('AA:BB:CC:DD:EE:00', 'ACTUATOR_EDGE');

    const options = fetchMock.mock.calls[2][1] as RequestInit;
    expect(options.method).toBe('POST');
    expect((options.headers as Headers).get('Authorization')).toBe('Bearer token');
    expect(options.body).toContain('Luz');
  });

  it.each([
    [401, 'sesión'], [403, 'permiso'], [409, 'MAC address'], [404, 'negocio'], [400, 'datos'], [500, '(500)'],
  ])('translates HTTP %s into a useful error', async (status, message) => {
    vi.spyOn(window, 'fetch').mockResolvedValue(new Response('', { status: status as number }));
    await expect(api.listDevices()).rejects.toThrow(message as string);
  });

  it('reports connection failures', async () => {
    vi.spyOn(window, 'fetch').mockRejectedValue(new Error('offline'));
    await expect(api.listEdges()).rejects.toThrow('conectar');
  });
});

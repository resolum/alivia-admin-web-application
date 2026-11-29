import { routes } from './app.routes';

describe('admin routes', () => {
  const admin = routes.find(route => route.path === '' && route.children)!.children!;

  it('gives Inicio and Perfil del negocio their own page instead of falling into the contracts redirect', () => {
    expect(admin.find(route => route.path === 'home')?.loadComponent).toBeDefined();
    expect(admin.find(route => route.path === 'business-profile')?.loadChildren).toBeDefined();
  });
});

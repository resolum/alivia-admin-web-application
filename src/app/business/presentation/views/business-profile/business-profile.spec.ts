import { ComponentFixture, TestBed } from '@angular/core/testing';
import { profile } from '../../../domain/business.fixtures';
import { BusinessApi } from '../../../infrastructure/business.api';
import { BusinessProfile } from './business-profile';

function setup(api: Partial<Record<keyof BusinessApi, ReturnType<typeof vi.fn>>>) {
  TestBed.configureTestingModule({ providers: [{ provide: BusinessApi, useValue: api }] });
  const fixture = TestBed.createComponent(BusinessProfile);
  return { fixture, element: fixture.nativeElement as HTMLElement };
}
async function settle(fixture: ComponentFixture<BusinessProfile>) { fixture.detectChanges(); await new Promise(resolve => setTimeout(resolve)); fixture.detectChanges(); }
const tab = (element: HTMLElement, label: string) => [...element.querySelectorAll<HTMLButtonElement>('[role=tab]')].find(item => item.textContent?.includes(label))!;
const button = (element: HTMLElement, label: string) => [...element.querySelectorAll<HTMLButtonElement>('button')].find(item => item.textContent?.includes(label))!;
const type = (element: HTMLElement, id: string, value: string) => { const input = element.querySelector<HTMLInputElement>(`#${id}`)!; input.value = value; input.dispatchEvent(new Event('input')); };

describe('BusinessProfile', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('shows each section of the profile in its tab', async () => {
    const { fixture, element } = setup({ profile: vi.fn().mockResolvedValue(profile()) });
    await settle(fixture);
    expect(element.querySelector('[role=tabpanel]')?.textContent).toContain('Alivia Tecnologías Asistivas S.A.C.');
    expect(tab(element, 'Identidad').getAttribute('aria-selected')).toBe('true');
    tab(element, 'contacto').click(); fixture.detectChanges();
    expect(element.querySelector('[role=tabpanel]')?.textContent).toContain('+51 984 123 456');
    tab(element, 'Ubicación').click(); fixture.detectChanges();
    expect(element.querySelector('[role=tabpanel]')?.textContent).toContain('San Borja');
    expect(element.querySelector('iframe')?.getAttribute('title')).toBe('Mapa de la sede de Alivia');
    tab(element, 'clientes').click(); fixture.detectChanges();
    expect(element.querySelector('[role=tabpanel]')?.textContent).toContain('Lunes a Viernes de 08:00 a 19:00');
  });

  it('moves between tabs with the arrow keys', async () => {
    const { fixture, element } = setup({ profile: vi.fn().mockResolvedValue(profile()) });
    await settle(fixture);
    tab(element, 'Identidad').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    fixture.detectChanges();
    expect(tab(element, 'clientes').getAttribute('aria-selected')).toBe('true');
  });

  it('marks a missing field as unregistered instead of leaving it blank', async () => {
    const { fixture, element } = setup({ profile: vi.fn().mockResolvedValue(profile({ mainActivity: null })) });
    await settle(fixture);
    expect(element.querySelector('[role=tabpanel]')?.textContent).toContain('Sin registrar');
  });

  it('saves the edited profile and opens the tab of an invalid field first', async () => {
    const update = vi.fn().mockResolvedValue(profile({ businessName: 'Alivia Perú' }));
    const { fixture, element } = setup({ profile: vi.fn().mockResolvedValue(profile()), update });
    await settle(fixture);
    // ngModel registers its control asynchronously, so each new input settles before typing.
    button(element, 'Editar perfil').click(); await settle(fixture);
    type(element, 'businessName', 'Alivia Perú');
    tab(element, 'clientes').click(); await settle(fixture);
    type(element, 'supportEmail', 'soporte');
    tab(element, 'Identidad').click(); await settle(fixture);
    button(element, 'Guardar cambios').click(); await settle(fixture);
    expect(update).not.toHaveBeenCalled();
    expect(tab(element, 'clientes').getAttribute('aria-selected')).toBe('true');
    type(element, 'supportEmail', 'soporte@alivia.pe'); await settle(fixture);
    button(element, 'Guardar cambios').click(); await settle(fixture);
    expect(update).toHaveBeenCalledWith(profile(), expect.objectContaining({ businessName: 'Alivia Perú', supportEmail: 'soporte@alivia.pe' }), null);
    expect(element.querySelector('.saved')?.textContent).toContain('Perfil actualizado');
  });

  it('explains a business without profile', async () => {
    const { fixture, element } = setup({ profile: vi.fn().mockResolvedValue(null) });
    await settle(fixture);
    expect(element.querySelector('.empty')?.textContent).toContain('aún no tiene un negocio con perfil');
  });
});

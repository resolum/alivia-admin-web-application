import { afterNextRender, afterRenderEffect, Component, computed, ElementRef, inject, Injector, OnDestroy, OnInit, signal, viewChild, viewChildren } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { districtOf } from '../../../../shared/domain/map-links';
import {
  BusinessProfile as Profile, FIELD_TAB, formOf, hoursText, logoError, mapQuery, phoneText, ProfileForm, ProfileTab, TABS, validate,
} from '../../../domain/business.entity';
import { BusinessApi } from '../../../infrastructure/business.api';

/** Legal identity, contact channels, location and client-facing data of the business, editable by its administrator. */
@Component({ selector: 'app-business-profile', imports: [FormsModule], templateUrl: './business-profile.html', styleUrl: './business-profile.css' })
export class BusinessProfile implements OnInit, OnDestroy {
  private readonly api = inject(BusinessApi);
  private readonly tabButtons = viewChildren<ElementRef<HTMLButtonElement>>('tabButton');
  private readonly pill = viewChild<ElementRef<HTMLElement>>('pill');
  private readonly map = viewChild<ElementRef<HTMLIFrameElement>>('map');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private resize: ResizeObserver | null = null;

  protected readonly tabs = TABS;
  protected readonly tab = signal<ProfileTab>('identity');
  protected readonly profile = signal<Profile | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly missing = signal(false);
  protected readonly editing = signal(false);
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly form = signal<ProfileForm | null>(null);
  protected readonly errors = signal<Partial<Record<keyof ProfileForm, string>>>({});
  protected readonly logo = signal<File | null>(null);
  protected readonly logoPreview = signal<string | null>(null);
  protected readonly logoProblem = signal<string | null>(null);

  protected readonly phoneText = phoneText;
  protected readonly hours = computed(() => hoursText(this.profile()?.businessHours ?? null));
  protected readonly district = computed(() => districtOf(this.profile()?.address?.formattedAddress ?? null));
  /** Coordinates as a "lat,lng" query, only when both are finite numbers: nothing else from the backend reaches a URL. */
  private readonly coordinates = computed(() => {
    const address = this.profile()?.address;
    return address && Number.isFinite(address.latitude) && Number.isFinite(address.longitude) ? mapQuery(address) : null;
  });
  protected readonly hasMap = computed(() => this.coordinates() !== null);
  protected readonly mapLink = computed(() => this.coordinates() && `https://www.google.com/maps/search/?api=1&query=${this.coordinates()}`);

  constructor() {
    // A fixed Google Maps origin plus numeric coordinates, so Angular's sanitizer needs no bypass for the embed.
    afterRenderEffect(() => {
      const frame = this.map()?.nativeElement;
      const query = this.coordinates();
      const url = query && `https://maps.google.com/maps?q=${query}&z=16&output=embed`;
      if (frame && url && frame.src !== url) frame.src = url;
    });
    // The pill follows the active tab; its first position is written without a transition so it never slides in from 0.
    afterRenderEffect(() => {
      const button = this.placePill(true);
      button?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      // A late web font or a reflow changes the tab widths: the pill follows without sliding.
      const list = this.pill()?.nativeElement.parentElement;
      if (list && !this.resize && typeof ResizeObserver !== 'undefined') {
        this.resize = new ResizeObserver(() => this.placePill(false));
        this.resize.observe(list);
      }
    });
  }

  /** Puts the pill under the active tab; without animate (first paint, resize) it jumps instead of sliding. */
  private placePill(animate: boolean): HTMLButtonElement | undefined {
    const index = this.tabs.findIndex(item => item.id === this.tab());
    const button = this.tabButtons()[index]?.nativeElement;
    const pill = this.pill()?.nativeElement;
    if (!button || !pill) return undefined;
    const ready = animate && pill.classList.contains('ready');
    if (!ready) pill.classList.remove('ready');
    pill.style.transform = `translateX(${button.offsetLeft}px)`;
    pill.style.width = `${button.offsetWidth}px`;
    if (!ready) { void pill.offsetWidth; pill.classList.add('ready'); }
    return button;
  }

  ngOnInit(): void { void this.initialize(); }

  private async initialize(): Promise<void> {
    try {
      const profile = await this.api.profile();
      this.profile.set(profile);
      this.missing.set(profile === null);
    } catch (error) { this.error.set(error instanceof Error ? error.message : 'No se pudo consultar el perfil del negocio.'); }
    finally { this.loading.set(false); }
  }

  ngOnDestroy(): void { this.dropPreview(); this.resize?.disconnect(); }

  protected select(tab: ProfileTab): void { this.tab.set(tab); }

  /** Arrow keys move between tabs, as in any tab list. */
  protected onTabKey(event: KeyboardEvent, index: number): void {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? this.tabs.length - 1 : step ? (index + step + this.tabs.length) % this.tabs.length : -1;
    if (target < 0) return;
    event.preventDefault();
    this.tab.set(this.tabs[target]!.id);
    this.tabButtons()[target]?.nativeElement.focus();
  }

  protected edit(): void {
    const profile = this.profile();
    if (!profile) return;
    this.form.set(formOf(profile)); this.errors.set({}); this.saved.set(false); this.error.set(null); this.editing.set(true);
  }

  protected cancel(): void { this.editing.set(false); this.form.set(null); this.errors.set({}); this.clearLogo(); }

  protected setField(key: keyof ProfileForm, value: string): void {
    this.form.update(form => form && { ...form, [key]: value });
    if (this.errors()[key]) this.errors.update(errors => { const { [key]: _, ...rest } = errors; return rest; });
  }

  protected chooseLogo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const problem = logoError(file);
    this.logoProblem.set(problem);
    if (problem) return;
    this.dropPreview();
    this.logo.set(file);
    this.logoPreview.set(URL.createObjectURL(file));
  }

  protected clearLogo(): void { this.dropPreview(); this.logo.set(null); this.logoProblem.set(null); }

  protected async save(): Promise<void> {
    const profile = this.profile(); const form = this.form();
    if (!profile || !form) return;
    const errors = validate(form);
    this.errors.set(errors);
    const first = Object.keys(errors)[0] as keyof ProfileForm | undefined;
    if (first) {
      this.tab.set(FIELD_TAB[first]);
      afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), { injector: this.injector });
      return;
    }
    this.saving.set(true); this.error.set(null);
    try {
      this.profile.set(await this.api.update(profile, form, this.logo()));
      this.cancel();
      this.saved.set(true);
    } catch (error) { this.error.set(error instanceof Error ? error.message : 'No se pudo guardar el perfil.'); }
    finally { this.saving.set(false); }
  }

  private dropPreview(): void {
    const url = this.logoPreview();
    if (url) URL.revokeObjectURL(url);
    this.logoPreview.set(null);
  }
}

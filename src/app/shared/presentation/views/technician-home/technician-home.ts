import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TechnicalOrder, formatDay, homeName, limaToday, orderCode, serviceTypeLabel, stageOf, window } from '../../../../operations/domain/technical-order.entity';
import { TechnicalOrdersApi } from '../../../../operations/infrastructure/technical-orders.api';

@Component({
  imports: [RouterLink],
  selector: 'app-technician-home',
  styleUrl: './technician-home.css',
  templateUrl: './technician-home.html',
})
export class TechnicianHome implements OnInit {
  private readonly api = inject(TechnicalOrdersApi);
  protected readonly orders = signal<TechnicalOrder[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly today = limaToday();
  protected readonly code = orderCode;
  protected readonly home = homeName;
  protected readonly typeLabel = serviceTypeLabel;
  protected readonly window = window;
  protected readonly day = formatDay;
  protected readonly todayOrders = computed(() => this.orders().filter(order => order.date === this.today && stageOf(order) !== 'CANCELED').sort((a, b) => a.startTime.localeCompare(b.startTime)));
  protected readonly next = computed(() => this.todayOrders().find(order => stageOf(order) !== 'COMPLETED') ?? null);
  protected readonly counts = computed(() => ({
    today: this.todayOrders().length,
    active: this.orders().filter(order => stageOf(order) === 'IN_PROGRESS').length,
    urgent: this.orders().filter(order => order.serviceType === 'MAINTENANCE' && ['ASSIGNED', 'IN_PROGRESS'].includes(stageOf(order))).length,
    pending: this.orders().filter(order => stageOf(order) === 'ASSIGNED').length,
  }));

  ngOnInit(): void { void this.load(); }
  protected async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    try { this.orders.set(await this.api.listMine()); }
    catch (error) { this.error.set(error instanceof Error ? error.message : 'No se pudo cargar tu jornada.'); }
    finally { this.loading.set(false); }
  }
}

import { Component, computed, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HiringStore } from '../../../application/hiring.store';
import { PlansStore } from '../../../application/plans.store';
import { SubscriptionsStore } from '../../../application/subscriptions.store';
import { HiringRequest, needsAttention, paymentState } from '../../../domain/hiring-request.entity';
import { formatDate, homeOf, Subscription } from '../../../domain/subscription.entity';

@Component({
  selector: 'app-commercial-home',
  imports: [RouterLink],
  templateUrl: './commercial-home.html',
  styleUrl: './commercial-home.css',
})
export class CommercialHome implements OnInit {
  protected readonly hiring = inject(HiringStore);
  protected readonly subscriptions = inject(SubscriptionsStore);
  protected readonly plans = inject(PlansStore);
  protected readonly payment = paymentState;
  protected readonly home = homeOf;
  protected readonly date = formatDate;

  protected readonly priority = computed(() => [...this.hiring.requests()]
    .sort((a, b) => Number(needsAttention(b)) - Number(needsAttention(a)) || b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 4));
  protected readonly renewals = computed(() => [...this.subscriptions.subscriptions()]
    .filter(item => item.status === 'ACTIVE')
    .sort((a, b) => a.nextBilling.localeCompare(b.nextBilling))
    .slice(0, 4));
  protected readonly decisionCount = computed(() => this.hiring.requests().filter(item => item.stage === 'TECHNICAL_EVALUATION').length);
  protected readonly loading = computed(() => this.hiring.loading() || this.subscriptions.loading() || this.plans.loading());
  protected readonly error = computed(() => this.hiring.error() || this.subscriptions.error() || this.plans.error());

  ngOnInit(): void { void this.load(); }
  protected async load(): Promise<void> {
    await Promise.all([this.hiring.load(), this.subscriptions.load(), this.plans.load()]);
  }
  protected stage(request: HiringRequest): string {
    return { REQUEST_AND_PAYMENT: 'Solicitud y pago', TECHNICAL_EVALUATION: 'Evaluación técnica', INSTALLATION: 'Instalación', COMPLETED: 'Completada' }[request.stage];
  }
  protected renewalDay(subscription: Subscription): string { return new Date(subscription.nextBilling).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', timeZone: 'America/Lima' }); }
}

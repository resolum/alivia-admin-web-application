import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { TechnicalOrder, limaToday, stageOf } from '../../../../operations/domain/technical-order.entity';
import { TechnicalOrdersApi } from '../../../../operations/infrastructure/technical-orders.api';

@Component({ selector: 'app-technician-metrics', templateUrl: './technician-metrics.html', styleUrl: './technician-metrics.css' })
export class TechnicianMetrics implements OnInit {
  private readonly api = inject(TechnicalOrdersApi);
  protected readonly orders = signal<TechnicalOrder[]>([]); protected readonly loading = signal(true); protected readonly error = signal<string|null>(null);
  protected readonly stats = computed(() => { const orders=this.orders(); const completed=orders.filter(o=>stageOf(o)==='COMPLETED'); const minutes=completed.map(o=>Math.max(0,(new Date(o.completedAt!).getTime()-new Date(o.startedAt!).getTime())/60000)).filter(Number.isFinite); const today=limaToday(); const weekStart=new Date(`${today}T00:00:00Z`); weekStart.setUTCDate(weekStart.getUTCDate()-6); const recent=orders.filter(o=>o.date>=weekStart.toISOString().slice(0,10)&&o.date<=today); return { total:orders.length, completed:completed.length, pending:orders.filter(o=>['ASSIGNED','PENDING'].includes(stageOf(o))).length, active:orders.filter(o=>stageOf(o)==='IN_PROGRESS').length, average:minutes.length?Math.round(minutes.reduce((a,b)=>a+b,0)/minutes.length):0, effectiveness:orders.length?Math.round(completed.length/orders.length*100):0, recent, types:['EVALUATION','INSTALLATION','MAINTENANCE'].map(type=>({type,label:{EVALUATION:'Revisiones',INSTALLATION:'Instalaciones',MAINTENANCE:'Incidencias'}[type]!,value:recent.filter(o=>o.serviceType===type).length})) }; });
  ngOnInit():void{void this.load()} protected async load():Promise<void>{this.loading.set(true);this.error.set(null);try{this.orders.set(await this.api.listMine())}catch(e){this.error.set(e instanceof Error?e.message:'No se pudieron cargar tus métricas.')}finally{this.loading.set(false)}}
}

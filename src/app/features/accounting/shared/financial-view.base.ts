import { Directive, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { HotelContextService } from '../../../core/services/hotel-context.service';
import { FolioService } from '../../../core/services/folio.service';
import { AccrualService } from '../../../core/services/accrual.service';
import { FolioResponse } from '../../../core/models/billing/folio-response.model';
import { AccrualResponse } from '../../../core/models/billing/accrual-response.model';
import { apiErrorMessage } from '../../../core/utils/api-error-message';

@Directive()
export abstract class FinancialViewBase {
  private readonly context = inject(HotelContextService);
  private readonly folioApi = inject(FolioService);
  private readonly accrualApi = inject(AccrualService);
  readonly view = inject(ActivatedRoute).snapshot.data['view'] as string;
  readonly folios = signal<FolioResponse[]>([]);
  readonly accruals = signal<AccrualResponse[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly from = signal('');
  readonly to = signal('');
  private readonly numberFormat = new Intl.NumberFormat('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  readonly titles: Record<string, string> = {
    overview: 'Фінансовий огляд', folios: 'Рахунки гостей', documents: 'Виписки рахунків',
    payments: 'Оплати', receivables: 'Заборгованість', revenue: 'Дохід за послугами', reports: 'Фінансові звіти'
  };
  readonly visibleAccruals = computed(() => this.accruals().filter(a =>
    a.active && (!this.from() || a.serviceDate >= this.from()) && (!this.to() || a.serviceDate <= this.to())));
  readonly payments = computed(() => this.folios().flatMap(f => f.payments ?? [])
    .filter(p => (!this.from() || p.paidAt.slice(0, 10) >= this.from()) && (!this.to() || p.paidAt.slice(0, 10) <= this.to()))
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt)));
  readonly debt = computed(() => this.folios().filter(f => f.balance > 0));
  readonly totalDebt = computed(() => this.debt().reduce((sum, f) => sum + Math.round(f.balance * 100), 0) / 100);
  readonly revenue = computed(() => this.visibleAccruals().reduce((sum, a) => sum + Math.round(a.amount * 100), 0) / 100);
  readonly paid = computed(() => this.payments().reduce((sum, p) => sum + Math.round(p.amount * 100), 0) / 100);
  private readonly reload = signal(0);

  constructor() {
    effect(onCleanup => {
      const hotelId = this.context.selectedHotelId();
      this.reload();
      this.folios.set([]);
      this.accruals.set([]);
      this.error.set('');
      if (!hotelId || this.view === 'reports') { this.loading.set(false); return; }
      this.loading.set(true);
      const request = this.view === 'revenue'
        ? this.accrualApi.getByHotelId(hotelId).subscribe({
            next: rows => { this.accruals.set(rows); this.loading.set(false); },
            error: e => this.fail(e)
          })
        : this.folioApi.getByHotelId(hotelId).subscribe({
            next: rows => { this.folios.set(rows); this.loading.set(false); },
            error: e => this.fail(e)
          });
      onCleanup(() => request.unsubscribe());
    });
  }
  refresh(): void { this.reload.update(v => v + 1); }
  money(value: number): string { return this.numberFormat.format(value ?? 0); }
  private fail(e: unknown): void {
    this.loading.set(false);
    this.error.set(apiErrorMessage(e, 'Не вдалося завантажити фінансові дані.'));
  }
}

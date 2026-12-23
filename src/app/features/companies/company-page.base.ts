import { Directive, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { CompanyResponse } from '../../core/models/company-response.model';
import { CompanyService } from '../../core/services/company.service';
import { CompanyFinanceService } from '../../core/services/company-finance.service';
import { HotelContextService } from '../../core/services/hotel-context.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { companyAtSlug } from './company-url';

@Directive()
export abstract class CompanyPageBase {
  protected readonly route = inject(ActivatedRoute);
  protected readonly api = inject(CompanyService);
  protected readonly finance = inject(CompanyFinanceService);
  protected readonly context = inject(HotelContextService);
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  protected readonly revision = signal(0);
  readonly slug = computed(() => this.params().get('companyName') ?? '');
  readonly hotelId = this.context.selectedHotelId;
  readonly company = signal<CompanyResponse | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  constructor() {
    effect(onCleanup => {
      const slug = this.slug(); this.revision();
      this.company.set(null); this.error.set(''); this.busy.set(true);
      const sub = this.api.getAll().subscribe({
        next: rows => {
          const c = companyAtSlug(slug, rows);
          this.company.set(c ?? null); this.busy.set(false);
          if (!c) this.error.set('Компанію не знайдено.');
        },
        error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося завантажити компанію.')); }
      });
      onCleanup(() => sub.unsubscribe());
    });
  }
  protected refresh(): void { this.revision.update(n => n + 1); }
  protected fail(e: unknown): void { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося виконати операцію.')); }
}

import { computed, Directive, effect, inject, signal } from '@angular/core';
import { HotelContextService } from '../../../core/services/hotel-context.service';
import { LedgerService } from '../../../core/services/ledger.service';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
@Directive()
export abstract class LedgerContext {
  protected readonly context = inject(HotelContextService);
  protected readonly api = inject(LedgerService);
  readonly hotelId = this.context.selectedHotelId;
  readonly entities = computed(() => this.context.selectedHotel()?.legalEntities ?? []);
  readonly entityId = signal<number | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  protected readonly reload = signal(0);
  constructor() {
    effect(() => {
      const entities = this.entities();
      if (!entities.some(e => e.id === this.entityId())) this.entityId.set(entities[0]?.id ?? null);
    });
  }
  refresh(): void { this.reload.update(n => n + 1); }
  protected fail(e: unknown): void {
    this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося виконати бухгалтерську операцію.'));
  }
}

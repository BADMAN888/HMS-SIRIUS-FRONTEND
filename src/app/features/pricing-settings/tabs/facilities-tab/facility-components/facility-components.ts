import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FacilityResponse } from '../../../../../core/models/billing/facility-response.model';
import { RateResponse } from '../../../../../core/models/billing/rate-response.model';
import { FacilityType } from '../../../../../core/models/enums/facility-type.enum';
import { ServiceComponentRequest, ServiceComponentResponse } from '../../../../../core/models/billing/service-component.model';
import { ComponentQuantityBasis } from '../../../../../core/models/enums/component-quantity-basis.enum';
import { ComponentPriceSource } from '../../../../../core/models/enums/component-price-source.enum';
import { QUANTITY_LABELS, QUANTITY_OPTIONS } from '../../../../../core/models/billing/component-quantity-options';
import { ServiceComponentService } from '../../../../../core/services/service-component.service';
import { apiErrorMessage } from '../../../../../core/utils/api-error-message';

@Component({
  selector: 'app-facility-components',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './facility-components.html',
  styleUrl: './facility-components.scss'
})
export class FacilityComponents {
  readonly parentId = input.required<number | null>();
  readonly facilities = input.required<FacilityResponse[]>();
  readonly rates = input.required<RateResponse[]>();
  readonly mode = signal<'rate' | 'facility'>('rate');
  readonly rateId = signal(0);
  readonly targetId = computed(() => this.mode() === 'rate' ? this.rateId() : this.parentId() ?? 0);
  private readonly api = inject(ServiceComponentService);
  readonly rows = signal<ServiceComponentResponse[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly editing = signal<number | null>(null);
  readonly labels = QUANTITY_LABELS;
  readonly sources = [ComponentPriceSource.FACILITY_PRICE, ComponentPriceSource.NONE];
  form: ServiceComponentRequest = this.empty();

  get rules(): ComponentQuantityBasis[] {
    return [...new Set([...QUANTITY_OPTIONS, this.form.quantityBasis])];
  }

  constructor() {
    effect(() => {
      const rates = this.rates();
      if (this.rateId() && !rates.some(r => r.id === this.rateId())) this.rateId.set(0);
    });
    effect(onCleanup => {
      const id = this.targetId();
      const mode = this.mode();
      this.reset();
      this.rows.set([]);
      this.error.set('');
      if (!id) return;
      const sub = (mode === 'rate' ? this.api.getByRate(id) : this.api.getByFacility(id)).subscribe({
        next: rows => this.rows.set(rows),
        error: e => this.error.set(apiErrorMessage(e, 'Не вдалося завантажити склад послуги.'))
      });
      onCleanup(() => sub.unsubscribe());
    });
  }

  private empty(): ServiceComponentRequest {
    return { facilityId: 0, priceSource: ComponentPriceSource.FACILITY_PRICE,
      quantityBasis: ComponentQuantityBasis.GUEST_NIGHTS, multiplier: 1,
      included: true, sortOrder: 0, active: true };
  }

  reset(): void { this.editing.set(null); this.form = this.empty(); }

  edit(row: ServiceComponentResponse): void {
    this.editing.set(row.id);
    this.form = { ...row };
    this.error.set('');
  }

  selectFacility(id: number): void {
    const facility = this.facilities().find(f => f.id === id);
    if (facility?.type === FacilityType.ACCOMMODATION) this.form.quantityBasis = ComponentQuantityBasis.ROOM_NIGHTS;
    else if (facility?.type === FacilityType.BREAKFAST || facility?.type === FacilityType.TAX || facility?.type === FacilityType.TOURIST_TAX) {
      this.form.quantityBasis = ComponentQuantityBasis.GUEST_NIGHTS;
    }
  }

  save(): void {
    const id = this.targetId();
    const mode = this.mode();
    if (!id) return;
    if (!this.form.facilityId || !Number.isFinite(this.form.multiplier) || this.form.multiplier <= 0) {
      this.error.set('Оберіть послугу та додатний множник.');
      return;
    }
    const request = { ...this.form, rateId: mode === 'rate' ? id : null, parentFacilityId: mode === 'facility' ? id : null };
    const rowId = this.editing();
    this.busy.set(true);
    this.error.set('');
    (rowId ? this.api.update(rowId, request) : this.api.create(request)).subscribe({
      next: row => {
        this.busy.set(false);
        if (this.targetId() !== id || this.mode() !== mode) return;
        this.rows.update(rows => [...rows.filter(r => r.id !== row.id), row].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id));
        this.reset();
      },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося зберегти складову.')); }
    });
  }

  remove(row: ServiceComponentResponse): void {
    if (!confirm(`Прибрати складову «${row.facilityName}»?`)) return;
    this.busy.set(true);
    this.api.deactivate(row.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.rows.update(rows => rows.filter(r => r.id !== row.id));
        if (this.editing() === row.id) this.reset();
      },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося прибрати складову.')); }
    });
  }
}

import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HotelContextService } from '../../../../core/services/hotel-context.service';
import { FacilityService } from '../../../../core/services/facility.service';
import { FacilityRequest } from '../../../../core/models/billing/facility-request.model';
import { FacilityResponse } from '../../../../core/models/billing/facility-response.model';
import { FacilityType } from '../../../../core/models/enums/facility-type.enum';
import { TaxStatus } from '../../../../core/models/enums/tax-status.enum';
import { ServiceCategory } from '../../../../core/models/enums/service-category.enum';
import { apiErrorMessage } from '../../../../core/utils/api-error-message';
import { FacilityComponents } from './facility-components/facility-components';
import { RateService } from '../../../../core/services/rate.service';
import { RoomCategoryService } from '../../../../core/services/room-category.service';
import { RateResponse } from '../../../../core/models/billing/rate-response.model';
import { forkJoin } from 'rxjs';

const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  [ServiceCategory.ACCOMMODATION]: 'Accommodation — Проживання',
  [ServiceCategory.FOOD_BEVERAGE]: 'Food & Beverage — Харчування',
  [ServiceCategory.SPA_WELLNESS]: 'SPA & Wellness — SPA та оздоровлення',
  [ServiceCategory.SPORTS_FITNESS]: 'Sports & Fitness — Спорт та фітнес',
  [ServiceCategory.TRANSPORTATION]: 'Transportation — Транспорт та трансфер',
  [ServiceCategory.HOUSEKEEPING_LAUNDRY]: 'Housekeeping & Laundry — Побутові послуги',
  [ServiceCategory.BUSINESS_SERVICES]: 'Business Services — Бізнес-послуги',
  [ServiceCategory.ENTERTAINMENT]: 'Entertainment — Розважальні послуги',
  [ServiceCategory.CONCIERGE_SERVICES]: 'Concierge Services — Консьєрж та персональні послуги',
  [ServiceCategory.GUEST_SERVICES]: 'Guest Services — Додаткові послуги для гостей',
  [ServiceCategory.KIDS_SERVICES]: 'Kids Services — Дитячі послуги',
  [ServiceCategory.PET_SERVICES]: 'Pet Services — Послуги для домашніх тварин',
  [ServiceCategory.EVENTS_WEDDINGS]: 'Events & Weddings — Весільні та святкові послуги',
  [ServiceCategory.RETAIL_SERVICES]: 'Retail Services — Торговельні послуги',
  [ServiceCategory.FINANCIAL_SERVICES]: 'Financial Services — Фінансові послуги',
  [ServiceCategory.MEDICAL_SERVICES]: 'Medical Services — Медичні послуги',
  [ServiceCategory.SECURITY_SERVICES]: 'Security Services — Послуги безпеки',
  [ServiceCategory.VIP_SERVICES]: 'VIP Services — VIP-послуги',
  [ServiceCategory.ECO_SPECIAL_SERVICES]: 'Eco & Special Services — Екологічні та спеціалізовані послуги'
};

const TAX_STATUS_LABELS: Record<TaxStatus, string> = {
  [TaxStatus.RESIDENT]: 'Резидент',
  [TaxStatus.NON_RESIDENT]: 'Нерезидент',
  [TaxStatus.EXEMPT]: 'Звільнений'
};

@Component({
  selector: 'app-facilities-tab',
  standalone: true,
  imports: [FormsModule, FacilityComponents],
  templateUrl: './facilities-tab.html',
  styleUrl: './facilities-tab.scss'
})
export class FacilitiesTab {
  private readonly hotelContext = inject(HotelContextService);
  private readonly facilityApi = inject(FacilityService);
  private readonly rateApi = inject(RateService);
  private readonly categoryApi = inject(RoomCategoryService);
  readonly rates = signal<RateResponse[]>([]);

  readonly facilities = signal<FacilityResponse[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly editingId = signal<number | null>(null);

  readonly categories = Object.values(ServiceCategory);
  readonly categoryLabels = CATEGORY_LABELS;
  readonly taxStatuses = [TaxStatus.RESIDENT, TaxStatus.NON_RESIDENT];

  form: FacilityRequest = this.emptyForm();
  private lastHotelId: number | null = null;

  constructor() {
    effect(() => {
      if (!this.hotelContext.ready()) return;
      const hotelId = this.hotelContext.selectedHotelId();
      if (hotelId === this.lastHotelId) return;
      this.lastHotelId = hotelId;
      this.startNew();
      this.rates.set([]);
      if (hotelId) {
        this.loadFacilities(hotelId);
        forkJoin({ rates: this.rateApi.getAll(), categories: this.categoryApi.getAllByHotelId(hotelId) }).subscribe({
          next: result => {
            if (this.hotelContext.selectedHotelId() !== hotelId) return;
            const ids = new Set(result.categories.map(c => c.id));
            this.rates.set(result.rates.filter(r => r.active && ids.has(r.categoryId)));
          },
          error: e => this.error.set(apiErrorMessage(e, 'Не вдалося завантажити тарифи.'))
        });
      } else {
        this.facilities.set([]);
      }
    });
  }

  private emptyForm(): FacilityRequest {
    return {
      hotelId: this.hotelContext.selectedHotelId() ?? 0,
      name: '',
      description: '',
      unit: 'шт.',
      active: true,
      type: FacilityType.STANDARD,
      category: ServiceCategory.GUEST_SERVICES,
      taxStatus: null,
      taxRateIds: []
    };
  }

  categoryLabel(category: ServiceCategory | null, type: FacilityType): string {
    return type === FacilityType.TAX ? 'Податок' : category ? CATEGORY_LABELS[category] : 'Без категорії';
  }

  get selectedCategory(): ServiceCategory | 'TAX' {
    return this.form.type === FacilityType.TAX ? 'TAX' : this.form.category ?? ServiceCategory.GUEST_SERVICES;
  }

  set selectedCategory(value: ServiceCategory | 'TAX') {
    this.form.category = value === 'TAX' ? null : value;
    this.form.type = value === 'TAX' ? FacilityType.TAX
      : value === ServiceCategory.ACCOMMODATION ? FacilityType.ACCOMMODATION : FacilityType.STANDARD;
    this.form.taxStatus = null;
  }

  get showPurpose(): boolean {
    return this.form.category === ServiceCategory.ACCOMMODATION || this.form.category === ServiceCategory.FOOD_BEVERAGE;
  }

  get purpose(): FacilityType {
    return [FacilityType.ACCOMMODATION, FacilityType.EARLY_CHECK_IN, FacilityType.LATE_CHECK_OUT, FacilityType.BREAKFAST]
      .includes(this.form.type) ? this.form.type : FacilityType.STANDARD;
  }

  set purpose(value: FacilityType) {
    this.form.type = value;
  }

  get purposes(): { value: FacilityType; label: string }[] {
    return this.form.category === ServiceCategory.ACCOMMODATION ? [
      { value: FacilityType.STANDARD, label: 'Звичайна послуга' },
      { value: FacilityType.ACCOMMODATION, label: 'Проживання за ніч' },
      { value: FacilityType.EARLY_CHECK_IN, label: 'Ранній заїзд' },
      { value: FacilityType.LATE_CHECK_OUT, label: 'Пізній виїзд' }
    ] : [
      { value: FacilityType.STANDARD, label: 'Звичайна послуга' },
      { value: FacilityType.BREAKFAST, label: 'Сніданок' }
    ];
  }

  taxLabel(status: TaxStatus | null): string {
    return status ? (TAX_STATUS_LABELS[status] ?? status) : '—';
  }

  get showTaxStatus(): boolean {
    return this.form.type === FacilityType.TAX;
  }

  loadFacilities(hotelId: number): void {
    this.loading.set(true);
    this.error.set('');
    this.facilityApi.getAllByHotelId(hotelId).subscribe({
      next: list => {
        const sorted = [...(list ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'uk'));
        this.facilities.set(sorted);
        this.loading.set(false);
      },
      error: e => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося завантажити послуги.'));
      }
    });
  }

  startNew(): void {
    this.editingId.set(null);
    this.form = this.emptyForm();
    this.error.set('');
    this.notice.set('');
  }

  selectFacility(f: FacilityResponse): void {
    this.editingId.set(f.id);
    this.form = {
      hotelId: f.hotelId,
      name: f.name,
      description: f.description ?? '',
      unit: f.unit,
      active: f.active,
      type: f.type,
      taxStatus: f.taxStatus,
      category: f.category,
      taxRateIds: (f.taxRates ?? []).filter(t => t.taxType !== 'TOURIST_TAX').map(t => t.id)
    };
    this.error.set('');
    this.notice.set('');
  }

  save(): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (!hotelId) return;

    const name = this.form.name.trim();
    const unit = this.form.unit.trim();
    if (!name || !unit) {
      this.error.set('Вкажіть назву та одиницю виміру послуги.');
      return;
    }

    const req: FacilityRequest = {
      ...this.form,
      hotelId,
      name,
      unit,
      description: this.form.description?.trim() ?? '',
      taxStatus: this.showTaxStatus ? this.form.taxStatus : null,
      taxRateIds: this.form.type === FacilityType.TAX ? [] : (this.form.taxRateIds ?? [])
    };

    const id = this.editingId();
    const op = id ? this.facilityApi.update(id, req) : this.facilityApi.create(req);

    this.saving.set(true);
    this.error.set('');
    this.notice.set('');

    op.subscribe({
      next: saved => {
        this.saving.set(false);
        this.loadFacilities(hotelId);
        if (id) {
          this.selectFacility(saved);
          this.notice.set(`Послугу «${saved.name}» оновлено.`);
        } else {
          this.startNew();
          this.notice.set(`Послугу «${saved.name}» створено.`);
        }
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося зберегти послугу.'));
      }
    });
  }

  deactivateCurrent(): void {
    const id = this.editingId();
    const f = this.facilities().find(x => x.id === id);
    if (f) this.deactivate(f);
  }

  deactivate(f: FacilityResponse): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (!hotelId || !confirm(`Деактивувати послугу «${f.name}»?`)) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    this.facilityApi.deactivate(f.id).subscribe({
      next: () => {
        this.saving.set(false);
        if (this.editingId() === f.id) this.startNew();
        this.loadFacilities(hotelId);
        this.notice.set(`Послугу «${f.name}» деактивовано.`);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося деактивувати послугу.'));
      }
    });
  }
}

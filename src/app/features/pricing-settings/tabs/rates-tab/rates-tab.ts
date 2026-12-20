import { Component, computed, effect, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';
import { DatePicker } from '../../../../shared/date-picker/date-picker';
import { HotelContextService } from '../../../../core/services/hotel-context.service';
import { RoomCategoryService } from '../../../../core/services/room-category.service';
import { RateService } from '../../../../core/services/rate.service';
import { PriceListService } from '../../../../core/services/price-list.service';
import { FacilityService } from '../../../../core/services/facility.service';
import { ServiceComponentService } from '../../../../core/services/service-component.service';
import { RoomCategoryResponse } from '../../../../core/models/hotel/room-category-response.model';
import { RateRequest } from '../../../../core/models/billing/rate-request.model';
import { RateResponse } from '../../../../core/models/billing/rate-response.model';
import { PriceListResponse, RateCalendarRow, RatePriceListRequest, RatePriceListResponse } from '../../../../core/models/billing/price-list.model';
import { FacilityResponse } from '../../../../core/models/billing/facility-response.model';
import { ServiceComponentRequest, ServiceComponentResponse } from '../../../../core/models/billing/service-component.model';
import { RateQuoteResponse } from '../../../../core/models/billing/rate-quote.model';
import { ComponentPriceSource } from '../../../../core/models/enums/component-price-source.enum';
import { ComponentQuantityBasis } from '../../../../core/models/enums/component-quantity-basis.enum';
import { FacilityType } from '../../../../core/models/enums/facility-type.enum';
import { TaxStatus } from '../../../../core/models/enums/tax-status.enum';
import { apiErrorMessage } from '../../../../core/utils/api-error-message';

type RateSubTab = 'calendar' | 'accruals' | 'info';

const DAY_LABELS: { value: number; label: string }[] = [
  { value: 1, label: 'Пн' },
  { value: 2, label: 'Вт' },
  { value: 3, label: 'Ср' },
  { value: 4, label: 'Чт' },
  { value: 5, label: 'Пт' },
  { value: 6, label: 'Сб' },
  { value: 7, label: 'Нд' }
];

const QUANTITY_BASIS_LABELS: Record<ComponentQuantityBasis, string> = {
  [ComponentQuantityBasis.PER_NIGHT]: 'За кожну ніч',
  [ComponentQuantityBasis.PER_GUEST_PER_NIGHT]: 'На кожного гостя за ніч',
  [ComponentQuantityBasis.PER_STAY]: 'Разово за проживання',
  [ComponentQuantityBasis.PER_GUEST]: 'На кожного гостя разово',
  [ComponentQuantityBasis.FIXED]: 'Фіксована кількість',
  [ComponentQuantityBasis.PARENT_MULTIPLIER]: 'Множник батьківської послуги'
};

const PRICE_SOURCE_LABELS: Record<ComponentPriceSource, string> = {
  [ComponentPriceSource.RATE_PRICE]: 'Застаріла базова ціна',
  [ComponentPriceSource.FACILITY_PRICE]: 'Ціна послуги з прайскуранта',
  [ComponentPriceSource.NONE]: 'Без власної ціни',
  [ComponentPriceSource.LEGACY_FACILITY_PRICE]: 'Застаріла ціна послуги'
};

@Component({
  selector: 'app-rates-tab',
  standalone: true,
  imports: [DecimalPipe, FormsModule, DatePicker],
  templateUrl: './rates-tab.html',
  styleUrl: './rates-tab.scss'
})
export class RatesTab {
  private readonly hotelContext = inject(HotelContextService);
  private readonly categoryApi = inject(RoomCategoryService);
  private readonly rateApi = inject(RateService);
  private readonly priceListApi = inject(PriceListService);
  private readonly facilityApi = inject(FacilityService);
  private readonly componentApi = inject(ServiceComponentService);

  readonly categories = signal<RoomCategoryResponse[]>([]);
  readonly rates = signal<RateResponse[]>([]);
  readonly priceLists = signal<PriceListResponse[]>([]);
  readonly facilities = signal<FacilityResponse[]>([]);

  readonly selectedRate = signal<RateResponse | null>(null);
  readonly creatingNew = signal(false);
  readonly subTab = signal<RateSubTab>('calendar');
  readonly filterCategoryId = signal<number>(0);

  readonly rateAssignments = signal<RatePriceListResponse[]>([]);
  readonly components = signal<ServiceComponentResponse[]>([]);
  readonly calendarRow = signal<RateCalendarRow | null>(null);
  readonly calendarQuote = signal<RateQuoteResponse | null>(null);
  readonly calendarError = signal('');

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  readonly dayOptions = DAY_LABELS;
  readonly quantityBases = [
    ComponentQuantityBasis.PER_NIGHT,
    ComponentQuantityBasis.PER_GUEST_PER_NIGHT,
    ComponentQuantityBasis.PER_STAY,
    ComponentQuantityBasis.PER_GUEST,
    ComponentQuantityBasis.FIXED
  ];
  readonly priceSources = [
    ComponentPriceSource.FACILITY_PRICE,
    ComponentPriceSource.NONE
  ];

  readonly today = new Date().toISOString().slice(0, 10);
  calendarFrom = this.today;
  calendarTo = this.addDays(this.today, 29);

  rateForm: RateRequest = this.emptyRateForm();
  assignmentForm: RatePriceListRequest = this.emptyAssignmentForm();
  componentForm: ServiceComponentRequest = this.emptyComponentForm();
  editingComponentId: number | null = null;

  readonly filteredRates = computed(() => {
    const catId = this.filterCategoryId();
    const list = this.rates();
    return catId ? list.filter(r => r.categoryId === catId) : list;
  });

  readonly activePriceLists = computed(() => this.priceLists().filter(pl => pl.active));
  readonly activeFacilities = computed(() => this.facilities().filter(f => f.active));

  readonly calendarDays = computed(() => {
    const row = this.calendarRow();
    if (!row) return [];
    const quoteByDate = new Map<string, { total: number; items: { name: string; amount: number }[] }>();
    for (const item of this.calendarQuote()?.components ?? []) {
      const entry = quoteByDate.get(item.serviceDate) ?? { total: 0, items: [] };
      entry.total += item.amount;
      entry.items.push({ name: item.name, amount: item.amount });
      quoteByDate.set(item.serviceDate, entry);
    }
    return row.cells.map(cell => {
      const q = quoteByDate.get(cell.date);
      const weekday = DAY_LABELS[(new Date(cell.date + 'T00:00:00').getDay() + 6) % 7]?.label ?? '';
      return {
        ...cell,
        weekday,
        quoteTotal: q?.total ?? null,
        quoteItems: q?.items ?? []
      };
    });
  });

  readonly calendarLeadingEmptyDays = computed(() => {
    const days = this.calendarDays();
    if (!days.length) return [];
    const firstWeekday = (new Date(days[0].date + 'T00:00:00').getDay() + 6) % 7;
    return Array.from({ length: firstWeekday }, (_, i) => i);
  });

  private lastHotelId: number | null = null;

  constructor() {
    effect(() => {
      if (!this.hotelContext.ready()) return;
      const hotelId = this.hotelContext.selectedHotelId();
      if (hotelId === this.lastHotelId) return;
      this.lastHotelId = hotelId;
      this.resetAll();
      if (hotelId) this.loadHotelData(hotelId);
    });
  }

  private addDays(isoDate: string, days: number): string {
    const d = new Date(isoDate + 'T00:00:00');
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  private emptyRateForm(): RateRequest {
    return { name: '', description: '', currency: 'UAH', categoryId: 0, active: true };
  }

  private emptyAssignmentForm(): RatePriceListRequest {
    return {
      priceListId: 0,
      validFrom: this.today,
      validTo: null,
      priority: 0,
      daysOfWeek: [1, 2, 3, 4, 5, 6, 7]
    };
  }

  private emptyComponentForm(rateId: number | null = null): ServiceComponentRequest {
    return {
      rateId,
      parentFacilityId: null,
      facilityId: 0,
      priceSource: ComponentPriceSource.FACILITY_PRICE,
      quantityBasis: ComponentQuantityBasis.PER_GUEST_PER_NIGHT,
      multiplier: 1,
      included: true,
      sortOrder: 0,
      active: true
    };
  }

  private resetAll(): void {
    this.categories.set([]);
    this.rates.set([]);
    this.priceLists.set([]);
    this.facilities.set([]);
    this.selectedRate.set(null);
    this.creatingNew.set(false);
    this.rateAssignments.set([]);
    this.components.set([]);
    this.calendarRow.set(null);
    this.calendarQuote.set(null);
    this.error.set('');
    this.notice.set('');
  }

  loadHotelData(hotelId: number, selectRateId?: number): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      categories: this.categoryApi.getAllByHotelId(hotelId),
      rates: this.rateApi.getAll(),
      priceLists: this.priceListApi.getAllByHotel(hotelId).pipe(catchError(() => of([]))),
      facilities: this.facilityApi.getAllByHotelId(hotelId)
    }).subscribe({
      next: res => {
        if (this.hotelContext.selectedHotelId() !== hotelId) return;
        const cats = res.categories ?? [];
        const catIds = new Set(cats.map(c => c.id));
        const hotelRates = (res.rates ?? []).filter(r => catIds.has(r.categoryId));
        this.categories.set(cats);
        this.rates.set(hotelRates);
        this.priceLists.set(res.priceLists ?? []);
        this.facilities.set((res.facilities ?? []).sort((a, b) => a.name.localeCompare(b.name, 'uk')));
        this.loading.set(false);

        const storedId = Number(sessionStorage.getItem(`hms.rates.last.${hotelId}`) ?? 0);
        const targetId = selectRateId ?? this.selectedRate()?.id ?? (storedId || undefined);
        const found = targetId ? hotelRates.find(r => r.id === targetId) : undefined;
        const toSelect = found ?? hotelRates[0];
        if (toSelect) this.openRate(toSelect, false);
      },
      error: e => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося завантажити тарифи.'));
      }
    });
  }

  categoryName(id: number): string {
    return this.categories().find(c => c.id === id)?.name ?? `Категорія #${id}`;
  }

  quantityBasisLabel(basis: ComponentQuantityBasis): string {
    return QUANTITY_BASIS_LABELS[basis] ?? basis;
  }

  priceSourceLabel(source: ComponentPriceSource): string {
    return PRICE_SOURCE_LABELS[source] ?? source;
  }

  formatDaysLabel(days: number[] | undefined): string {
    if (!days || days.length === 7 || days.length === 0) return 'Усі дні';
    const key = [...days].sort((a, b) => a - b).join(',');
    if (key === '1,2,3,4') return 'Будні (Пн–Чт)';
    if (key === '1,2,3,4,5') return 'Будні (Пн–Пт)';
    if (key === '5,6,7') return 'Вихідні (Пт–Нд)';
    if (key === '6,7') return 'Вихідні (Сб–Нд)';
    return days.map(d => DAY_LABELS.find(x => x.value === d)?.label ?? d).join(', ');
  }

  startNewRate(): void {
    this.selectedRate.set(null);
    this.creatingNew.set(true);
    this.rateForm = {
      ...this.emptyRateForm(),
      categoryId: this.filterCategoryId() || (this.categories()[0]?.id ?? 0)
    };
    this.error.set('');
    this.notice.set('');
  }

  openRate(rate: RateResponse, clearMessages = true): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (hotelId) sessionStorage.setItem(`hms.rates.last.${hotelId}`, String(rate.id));
    this.creatingNew.set(false);
    this.selectedRate.set(rate);
    this.rateForm = {
      name: rate.name,
      description: rate.description ?? '',
      currency: rate.currency,
      categoryId: rate.categoryId,
      active: rate.active
    };
    this.assignmentForm = this.emptyAssignmentForm();
    this.editingComponentId = null;
    this.componentForm = this.emptyComponentForm(rate.id);
    if (clearMessages) {
      this.error.set('');
      this.notice.set('');
    }
    this.loadRateDetails(rate.id);
  }

  private loadRateDetails(rateId: number): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (!hotelId) return;

    forkJoin({
      assignments: this.priceListApi.getRateAssignments(rateId).pipe(catchError(() => of([]))),
      components: this.componentApi.getByRate(rateId).pipe(catchError(() => of([])))
    }).subscribe({
      next: res => {
        if (this.selectedRate()?.id !== rateId) return;
        this.rateAssignments.set(res.assignments ?? []);
        this.components.set(res.components ?? []);
        this.componentForm.sortOrder = (res.components ?? []).length;
      },
      error: e => this.error.set(apiErrorMessage(e, 'Не вдалося завантажити деталі тарифу.'))
    });

    this.loadRateCalendar(rateId);
  }

  loadRateCalendar(rateId = this.selectedRate()?.id): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (!hotelId || !rateId || !this.calendarFrom || !this.calendarTo) return;
    if (this.calendarFrom > this.calendarTo) {
      this.calendarError.set('Дата початку не може бути пізніше дати завершення.');
      return;
    }

    const toQuote = this.addDays(this.calendarTo, 1);
    const diffDays = (new Date(toQuote).getTime() - new Date(this.calendarFrom).getTime()) / 86400000;
    if (diffDays > 93) {
      this.calendarError.set('Оберіть період до 93 днів.');
      return;
    }

    this.calendarError.set('');
    this.priceListApi.getCalendar(hotelId, this.calendarFrom, this.calendarTo).subscribe({
      next: cal => {
        if (this.selectedRate()?.id !== rateId) return;
        this.calendarRow.set(cal.rows.find(r => r.rateId === rateId) ?? null);
      },
      error: e => this.calendarError.set(apiErrorMessage(e, 'Не вдалося завантажити календар прайскурантів.'))
    });

    this.rateApi.getQuote(rateId, this.calendarFrom, toQuote, 1, 0, TaxStatus.EXEMPT).pipe(
      catchError(() => of(null))
    ).subscribe(quote => {
      if (this.selectedRate()?.id === rateId) this.calendarQuote.set(quote);
    });
  }

  setCalendarDays(days: number): void {
    this.calendarFrom = this.today;
    this.calendarTo = this.addDays(this.today, days - 1);
    this.loadRateCalendar();
  }

  prefillDateFromCalendar(date: string): void {
    this.assignmentForm = {
      ...this.assignmentForm,
      validFrom: date,
      validTo: this.assignmentForm.validTo && this.assignmentForm.validTo >= date ? this.assignmentForm.validTo : date
    };
  }

  saveRate(): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (!hotelId) return;

    const name = this.rateForm.name.trim();
    const currency = this.rateForm.currency.trim().toUpperCase();
    if (!name || currency.length !== 3 || !this.rateForm.categoryId) {
      this.error.set('Вкажіть назву тарифу, категорію номера та 3-літерну валюту.');
      return;
    }

    const req: RateRequest = {
      ...this.rateForm,
      name,
      currency,
      description: this.rateForm.description?.trim() ?? ''
    };

    const current = this.selectedRate();
    const op = current ? this.rateApi.update(current.id, req) : this.rateApi.create(req);

    this.saving.set(true);
    this.error.set('');
    this.notice.set('');

    op.subscribe({
      next: saved => {
        this.saving.set(false);
        this.creatingNew.set(false);
        this.loadHotelData(hotelId, saved.id);
        this.notice.set(current ? `Тариф «${saved.name}» оновлено.` : `Тариф «${saved.name}» створено.`);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося зберегти тариф.'));
      }
    });
  }

  deactivateRate(rate: RateResponse): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (!hotelId || !confirm(`Деактивувати тариф «${rate.name}»?`)) return;
    this.saving.set(true);
    this.error.set('');
    this.rateApi.delete(rate.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.selectedRate.set(null);
        this.loadHotelData(hotelId);
        this.notice.set(`Тариф «${rate.name}» деактивовано.`);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося деактивувати тариф.'));
      }
    });
  }

  // --- Price list assignments ---
  toggleDay(day: number): void {
    const current = this.assignmentForm.daysOfWeek;
    this.assignmentForm = {
      ...this.assignmentForm,
      daysOfWeek: current.includes(day) ? current.filter(d => d !== day) : [...current, day].sort((a, b) => a - b)
    };
  }

  setDaysPreset(days: number[]): void {
    this.assignmentForm = { ...this.assignmentForm, daysOfWeek: [...days] };
  }

  assignPriceList(): void {
    const rate = this.selectedRate();
    const hotelId = this.hotelContext.selectedHotelId();
    if (!rate || !hotelId || !this.assignmentForm.priceListId || !this.assignmentForm.validFrom) {
      this.error.set('Оберіть прайскурант та дату початку.');
      return;
    }

    const req: RatePriceListRequest = {
      ...this.assignmentForm,
      daysOfWeek: this.assignmentForm.daysOfWeek.length ? this.assignmentForm.daysOfWeek : [1, 2, 3, 4, 5, 6, 7]
    };

    this.saving.set(true);
    this.error.set('');
    this.notice.set('');

    this.priceListApi.assignToRate(rate.id, req).subscribe({
      next: () => {
        this.saving.set(false);
        this.assignmentForm = this.emptyAssignmentForm();
        this.loadHotelData(hotelId, rate.id);
        this.notice.set('Прайскурант призначено на період.');
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося призначити прайскурант.'));
      }
    });
  }

  removeAssignment(a: RatePriceListResponse): void {
    const rate = this.selectedRate();
    const hotelId = this.hotelContext.selectedHotelId();
    if (!rate || !hotelId || !confirm(`Прибрати прайскурант «${a.priceListName}» з цього періоду?`)) return;

    this.saving.set(true);
    this.error.set('');
    this.priceListApi.removeRateAssignment(rate.id, a.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.loadHotelData(hotelId, rate.id);
        this.notice.set('Призначення прайскуранта прибрано.');
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося прибрати прайскурант.'));
      }
    });
  }

  // --- Auto-accruals (ServiceComponents) ---
  onComponentFacilityChange(facilityId: number): void {
    const f = this.facilities().find(x => x.id === facilityId);
    if (!f) return;
    if (f.type === FacilityType.BREAKFAST || f.taxType === 'TOURIST_TAX' || f.type === FacilityType.TOURIST_TAX) {
      this.componentForm.priceSource = ComponentPriceSource.FACILITY_PRICE;
      this.componentForm.quantityBasis = ComponentQuantityBasis.PER_GUEST_PER_NIGHT;
    } else {
      this.componentForm.priceSource = ComponentPriceSource.FACILITY_PRICE;
      if (f.type === FacilityType.ACCOMMODATION) this.componentForm.quantityBasis = ComponentQuantityBasis.PER_NIGHT;
    }
  }

  saveComponent(): void {
    const rate = this.selectedRate();
    if (!rate || !this.componentForm.facilityId) {
      this.error.set('Оберіть послугу для автоматичного нарахування.');
      return;
    }

    const req: ServiceComponentRequest = {
      ...this.componentForm,
      rateId: rate.id,
      parentFacilityId: null
    };

    const op = this.editingComponentId
      ? this.componentApi.update(this.editingComponentId, req)
      : this.componentApi.create(req);

    this.saving.set(true);
    this.error.set('');
    this.notice.set('');

    op.subscribe({
      next: () => {
        this.saving.set(false);
        this.editingComponentId = null;
        this.componentForm = this.emptyComponentForm(rate.id);
        this.loadRateDetails(rate.id);
        this.notice.set('Автоматичне нарахування збережено.');
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося зберегти автонарахування.'));
      }
    });
  }

  editComponent(c: ServiceComponentResponse): void {
    this.editingComponentId = c.id;
    this.componentForm = {
      rateId: c.rateId,
      parentFacilityId: null,
      facilityId: c.facilityId,
      priceSource: c.priceSource,
      quantityBasis: c.quantityBasis,
      multiplier: c.multiplier,
      included: c.included,
      sortOrder: c.sortOrder,
      active: c.active
    };
  }

  cancelComponentEdit(): void {
    this.editingComponentId = null;
    this.componentForm = this.emptyComponentForm(this.selectedRate()?.id ?? null);
  }

  removeComponent(c: ServiceComponentResponse): void {
    const rate = this.selectedRate();
    if (!rate || !confirm(`Прибрати «${c.facilityName}» з автонарахувань тарифу?`)) return;
    this.saving.set(true);
    this.error.set('');
    this.componentApi.deactivate(c.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.loadRateDetails(rate.id);
        this.notice.set('Складову прибрано.');
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося прибрати складову.'));
      }
    });
  }
}

import { Component, DestroyRef, OnInit, effect, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { computed } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';
import { HotelContextService } from '../../core/services/hotel-context.service';
import { RoomCategoryService } from '../../core/services/room-category.service';
import { FacilityService } from '../../core/services/facility.service';
import { FacilityPriceService } from '../../core/services/facility-price.service';
import { RateService } from '../../core/services/rate.service';
import { PriceService } from '../../core/services/price.service';
import { PriceListService } from '../../core/services/price-list.service';
import { ServiceComponentService } from '../../core/services/service-component.service';
import { RoomCategoryResponse } from '../../core/models/hotel/room-category-response.model';
import { FacilityRequest } from '../../core/models/billing/facility-request.model';
import { FacilityResponse } from '../../core/models/billing/facility-response.model';
import { FacilityPriceRequest } from '../../core/models/billing/facility-price-request.model';
import { FacilityPriceResponse } from '../../core/models/billing/facility-price-response.model';
import { RateRequest } from '../../core/models/billing/rate-request.model';
import { RateResponse } from '../../core/models/billing/rate-response.model';
import { PriceRequest } from '../../core/models/billing/price-request.model';
import { PriceResponse } from '../../core/models/billing/price-response.model';
import {
  AdjustPriceListRequest,
  ClonePriceListRequest,
  PriceListItemRequest,
  PriceListRequest,
  PriceListResponse,
  RateCalendarResponse,
  RatePriceListRequest,
  RatePriceListResponse
} from '../../core/models/billing/price-list.model';
import { ServiceComponentRequest, ServiceComponentResponse } from '../../core/models/billing/service-component.model';
import { RateQuoteResponse } from '../../core/models/billing/rate-quote.model';
import { FacilityType } from '../../core/models/enums/facility-type.enum';
import { TaxStatus } from '../../core/models/enums/tax-status.enum';
import { ComponentPriceSource } from '../../core/models/enums/component-price-source.enum';
import { ComponentQuantityBasis } from '../../core/models/enums/component-quantity-basis.enum';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

type PricingTab = 'rates' | 'price-lists' | 'calendar' | 'facilities';

const DAY_LABELS: { value: number; label: string }[] = [
  { value: 1, label: 'Пн' },
  { value: 2, label: 'Вт' },
  { value: 3, label: 'Ср' },
  { value: 4, label: 'Чт' },
  { value: 5, label: 'Пт' },
  { value: 6, label: 'Сб' },
  { value: 7, label: 'Нд' }
];

@Component({
  selector: 'app-pricing-settings',
  standalone: true,
  imports: [MatIconModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './pricing-settings.html',
  styleUrl: './pricing-settings.scss'
})
export class PricingSettings implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly hotelContext = inject(HotelContextService);
  private readonly categoryApi = inject(RoomCategoryService);
  private readonly facilityApi = inject(FacilityService);
  private readonly facilityPriceApi = inject(FacilityPriceService);
  private readonly rateApi = inject(RateService);
  private readonly priceApi = inject(PriceService);
  private readonly priceListApi = inject(PriceListService);
  private readonly componentApi = inject(ServiceComponentService);

  readonly routeSection = signal<PricingTab>('rates');
  readonly hotelId = this.hotelContext.selectedHotelId;
  readonly categories = signal<RoomCategoryResponse[]>([]);
  readonly facilities = signal<FacilityResponse[]>([]);
  readonly rates = signal<RateResponse[]>([]);
  readonly priceLists = signal<PriceListResponse[]>([]);
  readonly calendar = signal<RateCalendarResponse | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  readonly selectedRate = signal<RateResponse | null>(null);
  readonly selectedPriceList = signal<PriceListResponse | null>(null);
  readonly cloningSource = signal<PriceListResponse | null>(null);
  readonly selectedFacility = signal<FacilityResponse | null>(null);

  readonly ratePriceLists = signal<RatePriceListResponse[]>([]);
  readonly ratePrices = signal<PriceResponse[]>([]);
  readonly facilityPrices = signal<FacilityPriceResponse[]>([]);
  readonly components = signal<ServiceComponentResponse[]>([]);
  readonly quote = signal<RateQuoteResponse | null>(null);
  readonly rateCalendarQuote = signal<RateQuoteResponse | null>(null);
  readonly rateCalendarError = signal('');
  readonly rateCalendarDays = computed(() => {
    const grouped = new Map<string, { date: string; total: number; items: { name: string; amount: number }[] }>();
    for (const item of this.rateCalendarQuote()?.components ?? []) {
      const day = grouped.get(item.serviceDate) ?? { date: item.serviceDate, total: 0, items: [] };
      day.total += item.amount;
      day.items.push({ name: item.name, amount: item.amount });
      grouped.set(item.serviceDate, day);
    }
    return [...grouped.values()].sort((a, b) => a.date.localeCompare(b.date));
  });
  readonly listPrices = signal<Record<number, FacilityPriceResponse | null>>({});

  readonly facilityTypes = Object.values(FacilityType);
  readonly taxStatuses = Object.values(TaxStatus);
  get priceSources(): ComponentPriceSource[] {
    const sources = [ComponentPriceSource.RATE_PRICE, ComponentPriceSource.FACILITY_PRICE, ComponentPriceSource.NONE];
    if (this.componentForm?.priceSource === ComponentPriceSource.LEGACY_FACILITY_PRICE) {
      sources.push(ComponentPriceSource.LEGACY_FACILITY_PRICE);
    }
    return sources;
  }

  priceSourceLabel(source: ComponentPriceSource): string {
    return {
      [ComponentPriceSource.RATE_PRICE]: 'Базова ціна прайскуранта',
      [ComponentPriceSource.FACILITY_PRICE]: 'Ціна послуги у прайскуранті',
      [ComponentPriceSource.LEGACY_FACILITY_PRICE]: 'Стара ціна збору за датою',
      [ComponentPriceSource.NONE]: 'Пакет без власної ціни'
    }[source];
  }
  readonly quantityBases = Object.values(ComponentQuantityBasis);
  readonly dayOptions = DAY_LABELS;

  readonly today = new Date().toISOString().slice(0, 10);
  rateCalendarFrom = this.today;
  rateCalendarTo = this.addDays(this.today, 13);
  readonly historyDate = signal(new Date().toISOString().slice(0, 10));

  calendarFrom = this.today;
  calendarTo = this.addDays(this.today, 13);
  calendarQuickForm: { rateId: number; priceListId: number; validFrom: string; validTo: string; priority: number; daysOfWeek: number[] } = {
    rateId: 0,
    priceListId: 0,
    validFrom: this.today,
    validTo: this.addDays(this.today, 13),
    priority: 0,
    daysOfWeek: [1, 2, 3, 4, 5, 6, 7]
  };

  readonly emptyRate = (): RateRequest => ({
    name: '',
    description: '',
    currency: 'UAH',
    categoryId: 0,
    active: true
  });
  rateForm: RateRequest = this.emptyRate();
  editingRate: number | null = null;

  readonly emptyPriceList = (): PriceListRequest => ({
    hotelId: this.hotelId() ?? 0,
    name: '',
    description: '',
    currency: 'UAH',
    basePrice: 0,
    active: true
  });
  priceListForm: PriceListRequest = this.emptyPriceList();
  editingPriceList: number | null = null;
  priceListItemForm: PriceListItemRequest = { facilityId: 0, price: 0 };

  cloneForm: ClonePriceListRequest = { name: '', percentDelta: 0, fixedDelta: 0, roundTo: null };
  adjustForm: AdjustPriceListRequest = {
    percentDelta: 0,
    fixedDelta: 0,
    roundTo: null,
    includeBasePrice: true,
    includeItems: true
  };

  ratePriceListForm: RatePriceListRequest = {
    priceListId: 0,
    validFrom: this.today,
    validTo: null,
    priority: 0,
    daysOfWeek: [1, 2, 3, 4, 5, 6, 7]
  };

  facilityForm: FacilityRequest = {
    hotelId: 0,
    name: '',
    description: '',
    unit: 'шт.',
    active: true,
    type: FacilityType.STANDARD,
    taxStatus: null
  };
  editingFacility: number | null = null;

  priceForm: PriceRequest = { rateId: 0, price: 0, validFrom: this.today, validTo: null };
  facilityPriceForm: FacilityPriceRequest = { facilityId: 0, price: 0, validFrom: this.today, validTo: null };

  componentForm: ServiceComponentRequest = {
    rateId: null,
    parentFacilityId: null,
    facilityId: 0,
    priceSource: ComponentPriceSource.FACILITY_PRICE,
    quantityBasis: ComponentQuantityBasis.FIXED,
    multiplier: 1,
    included: false,
    sortOrder: 0,
    active: true
  };
  editingComponent: number | null = null;

  quoteForm = { checkIn: this.today, checkOut: '', adults: 2, children: 0, taxStatus: TaxStatus.RESIDENT };
  componentContext: 'rate' | 'facility' = 'rate';
  private lastLoadedHotelId: number | null | undefined;

  constructor() {
    effect(() => {
      if (!this.hotelContext.ready()) return;
      const id = this.hotelContext.selectedHotelId();
      if (id === this.lastLoadedHotelId) return;
      this.lastLoadedHotelId = id;
      this.clearHotelData();
      if (id !== null) {
        this.loadHotel(id);
        if (this.routeSection() === 'calendar') this.loadCalendar();
      }
      else this.busy.set(false);
    });
  }

  ngOnInit(): void {
    this.syncSectionFromUrl();
    this.router.events.pipe(filter(event => event instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.syncSectionFromUrl());
    this.busy.set(true);
    this.hotelContext.loadHotels().subscribe({ error: e => this.fail(e) });
  }

  private addDays(isoDate: string, days: number): string {
    const d = new Date(isoDate + 'T00:00:00');
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  private loadHotel(id: number): void {
    this.busy.set(true);
    forkJoin({
      categories: this.categoryApi.getAllByHotelId(id),
      facilities: this.facilityApi.getAllByHotelId(id),
      priceLists: this.priceListApi.getAllByHotel(id).pipe(catchError(() => of([])))
    }).subscribe({
      next: x => {
        if (this.hotelContext.selectedHotelId() !== id) return;
        this.categories.set(x.categories ?? []);
        this.facilities.set(x.facilities ?? []);
        this.priceLists.set(x.priceLists ?? []);
        this.facilityForm = { ...this.facilityForm, hotelId: id };
        this.priceListForm = { ...this.priceListForm, hotelId: id };
        this.loadRates();
        this.loadFacilityCurrentPrices();
      },
      error: e => {
        if (this.hotelContext.selectedHotelId() === id) this.fail(e);
      }
    });
  }

  private clearHotelData(): void {
    this.categories.set([]);
    this.facilities.set([]);
    this.rates.set([]);
    this.priceLists.set([]);
    this.calendar.set(null);
    this.selectedRate.set(null);
    this.selectedPriceList.set(null);
    this.cloningSource.set(null);
    this.selectedFacility.set(null);
    this.ratePriceLists.set([]);
    this.ratePrices.set([]);
    this.facilityPrices.set([]);
    this.components.set([]);
    this.quote.set(null);
    this.listPrices.set({});
    this.error.set('');
    this.notice.set('');
  }

  private loadRates(): void {
    this.rateApi.getAll().subscribe({
      next: r => {
        const categoryIds = new Set(this.categories().map(c => c.id));
        this.rates.set((r ?? []).filter(rate => categoryIds.has(rate.categoryId)));
        this.busy.set(false);
      },
      error: e => this.fail(e)
    });
  }

  private reloadPriceLists(selectId?: number): void {
    const h = this.hotelId();
    if (!h) return;
    this.priceListApi.getAllByHotel(h).subscribe({
      next: lists => {
        this.priceLists.set(lists ?? []);
        const targetId = selectId ?? this.selectedPriceList()?.id;
        if (targetId) {
          this.selectedPriceList.set((lists ?? []).find(pl => pl.id === targetId) ?? null);
        }
      },
      error: e => this.fail(e)
    });
  }

  selectTab(tab: PricingTab): void { void this.router.navigate([tab], { relativeTo: this.route }); }

  private syncSectionFromUrl(): void {
    const section = this.router.url.split('?')[0].split('/').filter(Boolean).at(-1) as PricingTab | undefined;
    if (!section || !['rates', 'price-lists', 'calendar', 'facilities'].includes(section)) return;
    const changed = this.routeSection() !== section;
    this.routeSection.set(section);
    this.notice.set(''); this.error.set('');
    if (section === 'calendar' && changed) this.loadCalendar();
  }

  categoryName(id: number): string {
    return this.categories().find(c => c.id === id)?.name ?? `Категорія ${id}`;
  }

  get activePriceLists(): PriceListResponse[] {
    return this.priceLists().filter(pl => pl.active);
  }

  get componentFacilities(): FacilityResponse[] {
    return this.facilities().filter(f => f.active && f.type !== FacilityType.TOURIST_TAX);
  }

  get rateFacilities(): FacilityResponse[] {
    return this.facilities().filter(f => f.active);
  }

  get showTaxStatus(): boolean {
    return this.facilityForm.type === FacilityType.TOURIST_TAX;
  }

  // --- Weekday helpers ---
  toggleDay(list: number[], day: number): number[] {
    return list.includes(day) ? list.filter(d => d !== day) : [...list, day].sort((a, b) => a - b);
  }

  toggleRateDay(day: number): void {
    this.ratePriceListForm = {
      ...this.ratePriceListForm,
      daysOfWeek: this.toggleDay(this.ratePriceListForm.daysOfWeek, day)
    };
  }

  setRateDaysPreset(days: number[]): void {
    this.ratePriceListForm = { ...this.ratePriceListForm, daysOfWeek: [...days] };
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

  // --- Calendar ---
  loadCalendar(): void {
    const h = this.hotelId();
    if (!h || !this.calendarFrom || !this.calendarTo) return;
    this.run(this.priceListApi.getCalendar(h, this.calendarFrom, this.calendarTo), res => {
      this.calendar.set(res);
    });
  }

  setCalendarRangeDays(days: number): void {
    this.calendarFrom = this.today;
    this.calendarTo = this.addDays(this.today, days - 1);
    this.loadCalendar();
  }

  prefillCalendarAssign(rateId: number, date: string): void {
    this.calendarQuickForm = {
      ...this.calendarQuickForm,
      rateId,
      validFrom: date,
      validTo: date
    };
  }

  quickAssignFromCalendar(): void {
    const f = this.calendarQuickForm;
    if (!f.rateId || !f.priceListId || !f.validFrom) return;
    const req: RatePriceListRequest = {
      priceListId: f.priceListId,
      validFrom: f.validFrom,
      validTo: f.validTo || null,
      priority: f.priority,
      daysOfWeek: f.daysOfWeek.length ? f.daysOfWeek : [1, 2, 3, 4, 5, 6, 7]
    };
    this.run(this.priceListApi.assignToRate(f.rateId, req), () => {
      this.loadCalendar();
      this.loadRates();
      this.notice.set('Прайскурант призначено з календаря.');
    });
  }

  // --- Rates ---
  saveRate(): void {
    if (!this.rateForm.name.trim() || this.rateForm.categoryId <= 0 || this.rateForm.currency.trim().length !== 3) return;
    const op = this.editingRate
      ? this.rateApi.update(this.editingRate, this.rateForm)
      : this.rateApi.create(this.rateForm);
    this.run(op, () => {
      this.editingRate = null;
      this.rateForm = this.emptyRate();
      this.loadRates();
      this.notice.set('Тариф збережено.');
    });
  }

  editRate(r: RateResponse): void {
    this.editingRate = r.id;
    this.rateForm = {
      name: r.name,
      description: r.description,
      currency: r.currency,
      categoryId: r.categoryId,
      active: r.active
    };
  }

  deleteRate(r: RateResponse): void {
    if (!confirm(`Деактивувати тариф «${r.name}»?`)) return;
    this.run(this.rateApi.delete(r.id), () => {
      this.loadRates();
      this.notice.set('Тариф деактивовано.');
    });
  }

  openRate(r: RateResponse): void {
    this.selectedRate.set(r);
    this.priceForm = { rateId: r.id, price: 0, validFrom: this.today, validTo: null };
    this.ratePriceListForm = {
      priceListId: 0,
      validFrom: this.today,
      validTo: null,
      priority: 0,
      daysOfWeek: [1, 2, 3, 4, 5, 6, 7]
    };
    this.componentContext = 'rate';
    this.openRateComponents();
    this.quote.set(null);
    this.rateCalendarQuote.set(null);
    this.loadRateCalendar();
    forkJoin({
      assignments: this.priceListApi.getRateAssignments(r.id).pipe(catchError(() => of([]))),
      prices: this.priceApi.getHistory(r.id),
      components: this.componentApi.getByRate(r.id)
    }).subscribe({
      next: x => {
        if (this.selectedRate()?.id !== r.id) return;
        this.ratePriceLists.set(x.assignments ?? []);
        this.ratePrices.set(x.prices ?? []);
        this.components.set(x.components ?? []);
      },
      error: e => this.fail(e)
    });
  }

  loadRateCalendar(): void {
    const rate = this.selectedRate();
    if (!rate || !this.rateCalendarFrom || !this.rateCalendarTo || this.rateCalendarFrom > this.rateCalendarTo) return;
    const from = this.rateCalendarFrom;
    const to = this.addDays(this.rateCalendarTo, 1);
    if ((new Date(to).getTime() - new Date(from).getTime()) / 86400000 > 93) {
      this.rateCalendarError.set('Оберіть період до 93 днів.');
      return;
    }
    this.rateCalendarError.set('');
    this.rateCalendarQuote.set(null);
    this.rateApi.getQuote(rate.id, from, to, 1, 0, TaxStatus.EXEMPT).subscribe({
      next: quote => { if (this.selectedRate()?.id === rate.id) this.rateCalendarQuote.set(quote); },
      error: error => { if (this.selectedRate()?.id === rate.id) this.rateCalendarError.set(apiErrorMessage(error, 'Не вдалося завантажити календар тарифу.')); }
    });
  }

  assignPriceListToRate(): void {
    const r = this.selectedRate();
    if (!r || !this.ratePriceListForm.priceListId || !this.ratePriceListForm.validFrom) return;
    const req: RatePriceListRequest = {
      ...this.ratePriceListForm,
      daysOfWeek: this.ratePriceListForm.daysOfWeek.length ? this.ratePriceListForm.daysOfWeek : [1, 2, 3, 4, 5, 6, 7]
    };
    this.run(this.priceListApi.assignToRate(r.id, req), () => {
      this.loadRateCalendar();
      this.priceListApi.getRateAssignments(r.id).subscribe({
        next: x => this.ratePriceLists.set(x ?? []),
        error: e => this.fail(e)
      });
      this.loadRates();
      this.ratePriceListForm = {
        priceListId: 0,
        validFrom: this.today,
        validTo: null,
        priority: 0,
        daysOfWeek: [1, 2, 3, 4, 5, 6, 7]
      };
      this.notice.set('Прайскурант прив’язано до тарифу.');
    });
  }

  removeRatePriceList(a: RatePriceListResponse): void {
    const r = this.selectedRate();
    if (!r || !confirm(`Прибрати прайскурант «${a.priceListName}» з тарифу?`)) return;
    this.run(this.priceListApi.removeRateAssignment(r.id, a.id), () => {
      this.loadRateCalendar();
      this.priceListApi.getRateAssignments(r.id).subscribe({
        next: x => this.ratePriceLists.set(x ?? []),
        error: e => this.fail(e)
      });
      this.loadRates();
      this.notice.set('Прайскурант відв’язано від тарифу.');
    });
  }

  addRatePrice(): void {
    const r = this.selectedRate();
    if (!r || this.priceForm.price <= 0 || !this.priceForm.validFrom) return;
    this.run(this.priceApi.create({ ...this.priceForm, rateId: r.id }), () => {
      this.priceApi.getHistory(r.id).subscribe({
        next: x => this.ratePrices.set(x ?? []),
        error: e => this.fail(e)
      });
      this.loadRates();
      this.notice.set('Ціну тарифу додано.');
    });
  }

  lookupRateDate(): void {
    const r = this.selectedRate();
    if (!r || !this.historyDate()) return;
    this.priceApi.getPriceForDate(r.id, this.historyDate()).subscribe({
      next: p => this.notice.set(`Базова ціна на ${this.historyDate()}: ${p.price} ${r.currency}`),
      error: () => this.notice.set(`Для тарифу немає ціни на ${this.historyDate()}.`)
    });
  }

  openRateComponents(): void {
    const r = this.selectedRate();
    if (!r) return;
    this.componentContext = 'rate';
    this.componentForm = {
      rateId: r.id,
      parentFacilityId: null,
      facilityId: 0,
      priceSource: ComponentPriceSource.FACILITY_PRICE,
      quantityBasis: ComponentQuantityBasis.FIXED,
      multiplier: 1,
      included: false,
      sortOrder: this.components().length,
      active: true
    };
    this.editingComponent = null;
  }

  // --- Price Lists ---
  savePriceList(): void {
    const h = this.hotelId();
    if (!h || !this.priceListForm.name.trim() || this.priceListForm.basePrice <= 0 || this.priceListForm.currency.trim().length !== 3) return;
    const req: PriceListRequest = { ...this.priceListForm, hotelId: h };
    const op = this.editingPriceList
      ? this.priceListApi.update(this.editingPriceList, req)
      : this.priceListApi.create(req);
    this.run(op, saved => {
      this.editingPriceList = null;
      this.priceListForm = this.emptyPriceList();
      this.reloadPriceLists(saved.id);
      this.notice.set('Прайскурант збережено.');
    });
  }

  editPriceList(pl: PriceListResponse): void {
    this.editingPriceList = pl.id;
    this.priceListForm = {
      hotelId: pl.hotelId,
      name: pl.name,
      description: pl.description ?? '',
      currency: pl.currency,
      basePrice: pl.basePrice,
      active: pl.active
    };
  }

  cancelPriceList(): void {
    this.editingPriceList = null;
    this.priceListForm = this.emptyPriceList();
  }

  deactivatePriceList(pl: PriceListResponse): void {
    if (!confirm(`Деактивувати прайскурант «${pl.name}»?`)) return;
    this.run(this.priceListApi.deactivate(pl.id), () => {
      if (this.selectedPriceList()?.id === pl.id) this.selectedPriceList.set(null);
      if (this.cloningSource()?.id === pl.id) this.cloningSource.set(null);
      this.reloadPriceLists();
      this.notice.set('Прайскурант деактивовано.');
    });
  }

  openPriceList(pl: PriceListResponse): void {
    this.selectedPriceList.set(pl);
    this.priceListItemForm = { facilityId: 0, price: 0 };
    this.adjustForm = { percentDelta: 0, fixedDelta: 0, roundTo: null, includeBasePrice: true, includeItems: true };
  }

  startClonePriceList(pl: PriceListResponse): void {
    this.cloningSource.set(pl);
    this.cloneForm = { name: `${pl.name} (копія)`, percentDelta: 0, fixedDelta: 0, roundTo: null };
  }

  submitClonePriceList(): void {
    const src = this.cloningSource();
    if (!src || !this.cloneForm.name.trim()) return;
    this.run(this.priceListApi.clone(src.id, this.cloneForm), cloned => {
      this.cloningSource.set(null);
      this.reloadPriceLists(cloned.id);
      this.notice.set(`Створено копію прайскуранта «${cloned.name}».`);
    });
  }

  submitAdjustPriceList(): void {
    const pl = this.selectedPriceList();
    if (!pl) return;
    this.run(this.priceListApi.adjustPrices(pl.id, this.adjustForm), updated => {
      this.reloadPriceLists(updated.id);
      this.loadRates();
      this.notice.set(`Ціни прайскуранта «${updated.name}» оновлено.`);
    });
  }

  savePriceListItem(): void {
    const pl = this.selectedPriceList();
    if (!pl || !this.priceListItemForm.facilityId || this.priceListItemForm.price < 0) return;
    this.run(this.priceListApi.upsertItem(pl.id, this.priceListItemForm), () => {
      this.priceListItemForm = { facilityId: 0, price: 0 };
      this.reloadPriceLists(pl.id);
      this.notice.set('Ціну послуги в прайскуранті збережено.');
    });
  }

  editPriceListItem(facilityId: number, price: number): void {
    this.priceListItemForm = { facilityId, price };
  }

  removePriceListItem(facilityId: number, name: string): void {
    const pl = this.selectedPriceList();
    if (!pl || !confirm(`Прибрати послугу «${name}» з прайскуранта «${pl.name}»?`)) return;
    this.run(this.priceListApi.removeItem(pl.id, facilityId), () => {
      this.reloadPriceLists(pl.id);
      this.notice.set('Послугу прибрано з прайскуранта.');
    });
  }

  // --- Facilities ---
  openFacility(f: FacilityResponse): void {
    this.selectedFacility.set(f);
    this.componentContext = 'facility';
    this.facilityPriceForm = { facilityId: f.id, price: 0, validFrom: this.today, validTo: null };
    this.componentForm = {
      rateId: null,
      parentFacilityId: f.id,
      facilityId: 0,
      priceSource: ComponentPriceSource.FACILITY_PRICE,
      quantityBasis: ComponentQuantityBasis.FIXED,
      multiplier: 1,
      included: false,
      sortOrder: 0,
      active: true
    };
    forkJoin({
      prices: this.facilityPriceApi.getHistory(f.id),
      components: this.componentApi.getByFacility(f.id)
    }).subscribe({
      next: x => {
        this.facilityPrices.set(x.prices ?? []);
        this.components.set(x.components ?? []);
      },
      error: e => this.fail(e)
    });
  }

  saveFacility(): void {
    const h = this.hotelId();
    if (!h || !this.facilityForm.name.trim() || !this.facilityForm.unit.trim()) return;
    const req = {
      ...this.facilityForm,
      hotelId: h,
      taxStatus: this.facilityForm.type === FacilityType.TOURIST_TAX ? this.facilityForm.taxStatus : null
    };
    if (req.type === FacilityType.TOURIST_TAX && !req.taxStatus) {
      this.error.set('Для туристичного збору виберіть податковий статус.');
      return;
    }
    const op = this.editingFacility
      ? this.facilityApi.update(this.editingFacility, req)
      : this.facilityApi.create(req);
    this.run(op, () => {
      this.editingFacility = null;
      this.facilityForm = {
        hotelId: h,
        name: '',
        description: '',
        unit: 'шт.',
        active: true,
        type: FacilityType.STANDARD,
        taxStatus: null
      };
      this.reloadFacilities();
      this.notice.set('Послугу збережено.');
    });
  }

  editFacility(f: FacilityResponse): void {
    this.editingFacility = f.id;
    this.facilityForm = {
      hotelId: f.hotelId,
      name: f.name,
      description: f.description,
      unit: f.unit,
      active: f.active,
      type: f.type,
      taxStatus: f.taxStatus
    };
  }

  deactivateFacility(f: FacilityResponse): void {
    if (!confirm(`Деактивувати «${f.name}»?`)) return;
    this.run(this.facilityApi.deactivate(f.id), () => {
      this.reloadFacilities();
      this.notice.set('Послугу деактивовано; історію цін збережено.');
    });
  }

  addFacilityPrice(): void {
    const f = this.selectedFacility();
    if (!f || this.facilityPriceForm.price <= 0) return;
    this.run(this.facilityPriceApi.create({ ...this.facilityPriceForm, facilityId: f.id }), () => {
      this.facilityPriceApi.getHistory(f.id).subscribe({
        next: x => this.facilityPrices.set(x ?? []),
        error: e => this.fail(e)
      });
      this.loadFacilityCurrentPrices();
      this.notice.set('Базову ціну послуги додано.');
    });
  }

  lookupFacilityDate(): void {
    const f = this.selectedFacility();
    if (!f) return;
    this.facilityPriceApi.getPriceForDate(f.id, this.historyDate()).subscribe({
      next: p => this.notice.set(`Ціна на ${this.historyDate()}: ${p.price}`),
      error: () => this.notice.set(`Для цієї послуги немає ціни на ${this.historyDate()}.`)
    });
  }

  createComponent(): void {
    const f = this.componentForm.facilityId;
    if (!f) return;
    const op = this.editingComponent
      ? this.componentApi.update(this.editingComponent, this.componentForm)
      : this.componentApi.create(this.componentForm);
    this.run(op, () => {
      this.editingComponent = null;
      this.refreshComponents();
      this.notice.set('Складову збережено.');
    });
  }

  editComponent(c: ServiceComponentResponse): void {
    this.editingComponent = c.id;
    this.componentForm = {
      rateId: c.rateId,
      parentFacilityId: c.parentFacilityId,
      facilityId: c.facilityId,
      priceSource: c.priceSource,
      quantityBasis: c.quantityBasis,
      multiplier: c.multiplier,
      included: c.included,
      sortOrder: c.sortOrder,
      active: c.active
    };
  }

  removeComponent(c: ServiceComponentResponse): void {
    if (!confirm(`Деактивувати складову «${c.facilityName}»?`)) return;
    this.run(this.componentApi.deactivate(c.id), () => {
      this.refreshComponents();
      this.notice.set('Складову деактивовано.');
    });
  }

  private refreshComponents(): void {
    const r = this.selectedRate();
    const f = this.selectedFacility();
    const request = this.componentContext === 'rate' && r
      ? this.componentApi.getByRate(r.id)
      : f
        ? this.componentApi.getByFacility(f.id)
        : null;
    request?.subscribe({
      next: x => this.components.set(x ?? []),
      error: e => this.fail(e)
    });
  }

  quoteRate(): void {
    const r = this.selectedRate();
    if (!r || !this.quoteForm.checkIn || !this.quoteForm.checkOut) return;
    this.rateApi
      .getQuote(r.id, this.quoteForm.checkIn, this.quoteForm.checkOut, this.quoteForm.adults, this.quoteForm.children, this.quoteForm.taxStatus)
      .subscribe({
        next: q => this.quote.set(q),
        error: e => this.fail(e)
      });
  }

  cancelFacility(): void {
    this.editingFacility = null;
    this.facilityForm = {
      hotelId: this.hotelId() ?? 0,
      name: '',
      description: '',
      unit: 'шт.',
      active: true,
      type: FacilityType.STANDARD,
      taxStatus: null
    };
  }

  private reloadFacilities(): void {
    const h = this.hotelId();
    if (h) {
      this.facilityApi.getAllByHotelId(h).subscribe({
        next: x => {
          this.facilities.set(x ?? []);
          this.loadFacilityCurrentPrices();
        },
        error: e => this.fail(e)
      });
    }
  }

  private loadFacilityCurrentPrices(): void {
    this.listPrices.set({});
    const active = this.facilities().filter(f => f.active);
    if (!active.length) return;
    forkJoin(
      active.map(f => this.facilityPriceApi.getPriceForDate(f.id, this.today).pipe(catchError(() => of(null))))
    ).subscribe(prices => {
      const map: Record<number, FacilityPriceResponse | null> = {};
      active.forEach((f, i) => (map[f.id] = prices[i]));
      this.listPrices.set(map);
    });
  }

  private run<T>(source: import('rxjs').Observable<T>, done: (v: T) => void): void {
    this.busy.set(true);
    this.error.set('');
    source.subscribe({
      next: v => {
        this.busy.set(false);
        done(v);
      },
      error: e => this.fail(e)
    });
  }

  private fail(e: unknown): void {
    this.busy.set(false);
    this.error.set(apiErrorMessage(e, 'Операція не вдалася. Перевірте поля та правила backend.'));
  }
}

import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { MatAutocompleteModule, MatAutocompleteTrigger } from '@angular/material/autocomplete';
import { MatOptionModule } from '@angular/material/core';

import { AccrualRequest } from '../../../../core/models/billing/accrual-request.model';
import { AccrualResponse } from '../../../../core/models/billing/accrual-response.model';
import { FacilityResponse } from '../../../../core/models/billing/facility-response.model';
import { FolioResponse } from '../../../../core/models/billing/folio-response.model';
import { CompanyResponse } from '../../../../core/models/company-response.model';
import { LegalEntityResponse } from '../../../../core/models/legal-entity-response.model';
import { PaymentRequest } from '../../../../core/models/billing/payment-request.model';
import { BalanceOperationRequest } from '../../../../core/models/billing/balance-operation-request.model';
import { BalanceAccountResponse } from '../../../../core/models/billing/balance-account-response.model';
import { FolioPartiesRequest } from '../../../../core/models/billing/folio-parties-request.model';
import { FolioRequest } from '../../../../core/models/billing/folio-request.model';
import { FolioReopenRequest } from '../../../../core/models/billing/folio-reopen-request.model';
import { FolioStatus } from '../../../../core/models/enums/folio-status.enum';
import { PaymentMethod } from '../../../../core/models/enums/payment-method.enum';
import { BalanceAccountStatus } from '../../../../core/models/enums/balance-account-status.enum';
import { ProfileResponse } from '../../../../core/models/profile/profile-response.model';
import { ReservationResponse } from '../../../../core/models/reservation/reservation-response.model';

import { AccrualService } from '../../../../core/services/accrual.service';

import { FacilityPriceService } from '../../../../core/services/facility-price.service';
import { FolioService } from '../../../../core/services/folio.service';
import { CompanyService } from '../../../../core/services/company.service';
import { LegalEntityService } from '../../../../core/services/legal-entity.service';
import { PaymentService } from '../../../../core/services/payment.service';
import { ProfileService } from '../../../../core/services/profile.service';
import { BalanceAccountService } from '../../../../core/services/balance-account.service';
import { ReservationService } from '../../../../core/services/reservation.service';
import {FacilityService} from '../../../../core/services/facility.service';
import { FolioDetails } from '../../../../shared/folio-details/folio-details';
import { AccrualBillingPanels } from './accrual-billing-panels';
import { catchError, concatMap, forkJoin, from, of, tap, toArray } from 'rxjs';

@Component({
  selector: 'app-accrual-tab',
  standalone: true,
  imports: [FormsModule, CurrencyPipe, DatePipe, MatAutocompleteModule, MatOptionModule, FolioDetails, AccrualBillingPanels],
  templateUrl: './accrual-tab.html',
  styleUrl: './accrual-tab.scss'
})
export class AccrualTab implements OnInit {
  private pendingAccrualBatch: { fingerprint: string; key: string } | null = null;
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private get reservationRoute(): ActivatedRoute { return this.route.parent ?? this.route; }
  private readonly reservationService = inject(ReservationService);
  private readonly facilityService = inject(FacilityService);
  private readonly facilityPriceService = inject(FacilityPriceService);
  private readonly folioService = inject(FolioService);
  private readonly companyService = inject(CompanyService);
  private readonly legalEntityService = inject(LegalEntityService);
  private readonly accrualService = inject(AccrualService);
  private readonly paymentService = inject(PaymentService);
  private readonly profileService = inject(ProfileService);
  private readonly balanceAccountService = inject(BalanceAccountService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly priceLoading = signal(false);

  readonly error = signal('');
  readonly success = signal('');
  readonly priceError = signal('');

  readonly reservationId = signal<number | null>(null);
  readonly hotelId = signal<number | null>(null);
  readonly primaryGuestId = signal<number | null>(null);
  readonly primaryGuest = signal<ProfileResponse | null>(null);
  readonly guestBalanceAccounts = signal<BalanceAccountResponse[]>([]);
  readonly folioPayerBalance = signal(0);
  private payerBalanceRequestSequence = 0;
  readonly activeGuestBalance = computed(() =>
    this.guestBalanceAccounts()
      .filter(account => account.status === BalanceAccountStatus.ACTIVE)
      .reduce((total, account) => total + Number(account.balance ?? 0), 0)
  );
  readonly profiles = signal<ProfileResponse[]>([]);
  readonly reservations = signal<ReservationResponse[]>([]);

  readonly facilities = signal<FacilityResponse[]>([]);
  readonly selectedFacilityId = signal<number | null>(null);
  readonly facilitySearch = signal('');
  readonly filteredFacilities = computed(() => {
    const query = this.facilitySearch().trim().toLocaleLowerCase();
    const facilities = this.facilities();
    if (!query) return facilities;
    return facilities.filter(item =>
      this.facilityOptionLabel(item).toLocaleLowerCase().includes(query)
    );
  });
  readonly selectedServiceDate = signal(this.getLocalDate());
  readonly selectedServiceEndDate = signal(this.getLocalDate());
  readonly servicePeriodPickerOpen = signal(false);
  readonly serviceCalendarMonth = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly serviceCalendarDays = computed(() => {
    const month = this.serviceCalendarMonth();
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(first);
    start.setDate(1 - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return {
        date: day,
        iso: this.formatIsoDate(day),
        currentMonth: day.getMonth() === month.getMonth()
      };
    });
  });
  readonly servicePeriodLabel = computed(() => {
    const start = this.selectedServiceDate();
    const end = this.selectedServiceEndDate();
    if (!start) return 'Оберіть період послуги';
    return end ? `${this.formatServiceDate(start)} — ${this.formatServiceDate(end)}` : `${this.formatServiceDate(start)} — оберіть дату завершення`;
  });
  readonly selectedServiceDates = computed(() =>
    this.getDateRange(this.selectedServiceDate(), this.selectedServiceEndDate())
  );
  readonly accrualDestinationId = signal<number | null>(null);
  private serviceDateSelection: 'start' | 'end' = 'start';

  readonly facilityPrice = signal<number | null>(null);
  readonly facilityPrices = signal<number[]>([]);

  readonly folios = signal<FolioResponse[]>([]);
  readonly legalEntities = signal<LegalEntityResponse[]>([]);
  readonly companies = signal<CompanyResponse[]>([]);
  readonly unassignedAccruals = signal<AccrualResponse[]>([]);
  readonly unassignedError = signal('');
  readonly selectedFolioId = signal<number | null>(null);
  readonly selectedFolioIds = signal<number[]>([]);
  readonly selectedAccrualIds = signal<number[]>([]);
  readonly folioFormOpen = signal(false);
  readonly folioDetailsOpen = signal(false);

  readonly openFolios = computed(() =>
    this.folios().filter(folio => folio.status === FolioStatus.OPEN)
  );

  readonly closedFolios = computed(() =>
    this.folios().filter(folio => folio.status === FolioStatus.CLOSED)
  );

  readonly selectedFolio = computed(() =>
    this.openFolios().find(
      folio => folio.id === this.selectedFolioId()
    ) ?? null
  );

  readonly detailFolio = computed(() =>
    this.folios().find(folio => folio.id === this.selectedFolioId()) ?? null
  );

  readonly selectedFacility = computed(() =>
    this.facilities().find(
      facility => facility.id === this.selectedFacilityId()
    ) ?? null
  );

  readonly selectedAccruals = computed(() => {
    const selectedIds = new Set(this.selectedAccrualIds());
    return this.unassignedAccruals().filter(accrual => accrual.active && selectedIds.has(accrual.id));
  });

  folioAccruals(folio: FolioResponse): AccrualResponse[] {
    return (folio.accruals ?? []).filter(accrual => accrual.active);
  }

  readonly selectedAccrualTotal = computed(() =>
    this.selectedAccruals().reduce((total, accrual) => total + Number(accrual.amount), 0)
  );

  readonly estimatedTotal = computed(() => {
    const quantity = this.quantity;
    const prices = this.facilityPrices();
    if (!prices.length || !Number.isFinite(quantity) || quantity <= 0) {
      return 0;
    }
    return prices.reduce((total, price) => total + price, 0) * quantity;
  });

  readonly accruals = computed(() =>
    [
      ...this.folios().flatMap(folio => folio.accruals ?? []),
      ...this.unassignedAccruals()
    ]
      .filter(accrual => accrual.active)
      .filter(accrual => !accrual.folioId)
      .sort(
        (a, b) =>
          new Date(b.accruedAt).getTime() -
          new Date(a.accruedAt).getTime()
      )
  );

  readonly cancelledAccruals = computed(() =>
    [
      ...this.folios().flatMap(folio => folio.accruals ?? []),
      ...this.unassignedAccruals()
    ]
      .filter(accrual => !accrual.active && Number(accrual.amount) >= 0)
      .sort((a, b) => new Date(b.accruedAt).getTime() - new Date(a.accruedAt).getTime())
  );

  readonly selectableAccrualIds = computed(() =>
    this.accruals().filter(accrual => !accrual.folioId).map(accrual => accrual.id)
  );

  readonly allAccrualsSelected = computed(() =>
    this.selectableAccrualIds().length > 0 &&
    this.selectableAccrualIds().every(id => this.selectedAccrualIds().includes(id))
  );

  readonly totalAmount = computed(() =>
    this.folios().reduce(
      (total, folio) => total + Number(folio.totalAmount ?? 0), 0
    ) + this.unassignedAccruals().filter(accrual => accrual.active).reduce(
      (total, accrual) => total + Number(accrual.amount ?? 0), 0
    )
  );

  readonly paidAmount = computed(() =>
    this.folios().reduce(
      (total, folio) => total + Number(folio.paidAmount ?? 0),
      0
    )
  );

  readonly balance = computed(() =>
    this.folios().reduce(
      (total, folio) => total + Number(folio.balance ?? 0),
      0
    )
  );

  quantity = 1;
  private routeRequestVersion = 0;
  private guestAccountsRequestVersion = 0;

  ngOnInit(): void {
    this.reservationRoute.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const requestVersion = ++this.routeRequestVersion;
      const id = Number(params.get('id'));

      if (!Number.isInteger(id) || id <= 0) {
        this.error.set('Не вдалося визначити номер бронювання.');
        this.loading.set(false);
        return;
      }

      this.reservationId.set(id);
      this.loadReservation(id, requestVersion);
    });
  }

  private loadReservation(reservationId: number, requestVersion: number): void {
    this.loading.set(true);
    this.error.set('');

    this.reservationService.getById(reservationId).subscribe({
      next: reservation => {
        if (requestVersion !== this.routeRequestVersion) return;
        const hotelId = reservation.room?.hotelId;
        this.primaryGuestId.set(reservation.primaryGuest?.id ?? null);
        this.primaryGuest.set(reservation.primaryGuest ?? null);
        this.reservations.set([reservation]);
        this.profileService.getAll().subscribe({
          next: profiles => { if (requestVersion === this.routeRequestVersion) this.profiles.set(profiles ?? []); },
          error: () => { if (requestVersion === this.routeRequestVersion) this.profiles.set(reservation.primaryGuest ? [reservation.primaryGuest] : []); }
        });

        if (hotelId === null || hotelId === undefined) {
          this.error.set(
            'Не вдалося визначити готель для цього бронювання.'
          );
          this.loading.set(false);
          return;
        }

        this.hotelId.set(hotelId);
        this.loadGuestBalanceAccounts(reservation.primaryGuest?.id ?? null, hotelId, requestVersion);
        this.reservationService.getAll().subscribe({
          next: reservations => {
            if (requestVersion !== this.routeRequestVersion) return;
            const sameHotel = (reservations ?? []).filter(item => item.room?.hotelId === hotelId);
            if (!sameHotel.some(item => item.id === reservation.id)) sameHotel.push(reservation);
            this.reservations.set(sameHotel);
          },
          error: () => { if (requestVersion === this.routeRequestVersion) this.reservations.set([reservation]); }
        });
        this.legalEntityService.getByHotelId(hotelId).subscribe({
          next: entities => { if (requestVersion === this.routeRequestVersion) this.legalEntities.set(entities ?? []); },
          error: () => { if (requestVersion === this.routeRequestVersion) this.legalEntities.set([]); }
        });
        this.companyService.getAll().subscribe({
          next: companies => { if (requestVersion === this.routeRequestVersion) this.companies.set(companies ?? []); },
          error: () => { if (requestVersion === this.routeRequestVersion) this.companies.set([]); }
        });
        this.loadFacilities(hotelId, reservationId, requestVersion);
      },
      error: () => {
        if (requestVersion !== this.routeRequestVersion) return;
        this.error.set('Не вдалося завантажити дані бронювання.');
        this.loading.set(false);
      }
    });
  }

  private loadFacilities(
    hotelId: number,
    reservationId: number,
    requestVersion: number
  ): void {
    this.facilityService.getActiveByHotelId(hotelId).subscribe({
      next: facilities => {
        if (requestVersion !== this.routeRequestVersion) return;
        // The endpoint already returns every active facility for this hotel.
        // Keep all types available here, including breakfast, check-in/out,
        // and tourist-tax services.
        const availableFacilities = facilities ?? [];
        this.facilities.set(availableFacilities);

        if (availableFacilities.length > 0) {
          this.selectedFacilityId.set(null);
          this.facilitySearch.set('');
          this.facilityPrice.set(null);
          this.facilityPrices.set([]);
          this.priceError.set('');
        } else {
          this.selectedFacilityId.set(null);
          this.facilitySearch.set('');
          this.facilityPrice.set(null);
          this.facilityPrices.set([]);
          this.priceError.set(
            'Для цього готелю немає активних послуг.'
          );
        }

        this.loadFolios(reservationId, requestVersion);
      },
      error: () => {
        if (requestVersion !== this.routeRequestVersion) return;
        this.facilities.set([]);
        this.selectedFacilityId.set(null);
        this.facilityPrice.set(null);
        this.priceError.set('Не вдалося завантажити список послуг.');
        this.loadFolios(reservationId, requestVersion);
      }
    });
  }

  private loadFolios(reservationId: number, requestVersion: number): void {
    this.unassignedError.set('');
    forkJoin({
      folios: this.folioService.getByReservationId(reservationId),
      unassigned: this.accrualService
        .getUnassignedByReservationId(reservationId)
        .pipe(catchError(() => {
          if (requestVersion === this.routeRequestVersion) this.unassignedError.set('Не вдалося завантажити нарахування, ще не прив’язані до рахунку.');
          return of([] as AccrualResponse[]);
        }))
    }).subscribe({
      next: data => {
        if (requestVersion !== this.routeRequestVersion) return;
        this.setFolioData(data.folios ?? []);
        this.unassignedAccruals.set(data.unassigned ?? []);
        this.loading.set(false);
      },
      error: () => {
        if (requestVersion !== this.routeRequestVersion) return;
        this.folios.set([]);
        this.selectedFolioId.set(null);
        this.error.set(
          'Не вдалося завантажити рахунки цього бронювання.'
        );
        this.loading.set(false);
      }
    });
  }

  facilityOptionLabel(facility: FacilityResponse): string {
    return `${facility.name} (${facility.unit})`;
  }

  readonly displayFacility = (value: FacilityResponse | string | null): string => {
    if (!value) return '';
    return typeof value === 'string' ? value : this.facilityOptionLabel(value);
  };

  adjustQuantity(amount: number): void {
    this.quantity = Math.max(1, Math.floor(Number(this.quantity) || 1) + amount);
  }

  onFacilitySearchInput(value: string): void {
    this.facilitySearch.set(value);
    const query = value.trim().toLocaleLowerCase();
    const exact = this.facilities().find(item =>
      this.facilityOptionLabel(item).toLocaleLowerCase() === query
    );
    const nextId = exact?.id ?? null;
    if (this.selectedFacilityId() !== nextId) {
      this.selectedFacilityId.set(nextId);
      this.loadFacilityPrice();
    } else if (!query) {
      this.selectedFacilityId.set(null);
      this.loadFacilityPrice();
    }
  }

  selectFacility(facility: FacilityResponse): void {
    this.selectedFacilityId.set(facility.id);
    this.facilitySearch.set(this.facilityOptionLabel(facility));
    this.loadFacilityPrice();
  }

  toggleServicePeriodPicker(): void {
    if (!this.servicePeriodPickerOpen()) {
      const [year, month] = this.selectedServiceDate().split('-').map(Number);
      this.serviceCalendarMonth.set(new Date(year, month - 1, 1));
      this.serviceDateSelection = 'start';
    }
    this.servicePeriodPickerOpen.update(open => !open);
  }

  shiftServiceCalendar(offset: number): void {
    const month = this.serviceCalendarMonth();
    this.serviceCalendarMonth.set(new Date(month.getFullYear(), month.getMonth() + offset, 1));
  }

  selectServicePeriodDate(iso: string): void {
    if (this.serviceDateSelection === 'start') {
      this.selectedServiceDate.set(iso);
      this.selectedServiceEndDate.set('');
      this.serviceDateSelection = 'end';
      this.loadFacilityPrice();
      return;
    }
    if (iso < this.selectedServiceDate()) {
      this.selectedServiceDate.set(iso);
      this.selectedServiceEndDate.set('');
      this.loadFacilityPrice();
      return;
    }
    this.selectedServiceEndDate.set(iso);
    this.serviceDateSelection = 'start';
    this.servicePeriodPickerOpen.set(false);
    this.loadFacilityPrice();
  }

  isServicePeriodDateSelected(iso: string): boolean {
    return iso === this.selectedServiceDate() || iso === this.selectedServiceEndDate();
  }

  isServicePeriodDateInRange(iso: string): boolean {
    const start = this.selectedServiceDate();
    const end = this.selectedServiceEndDate();
    return Boolean(start && end && iso > start && iso < end);
  }

  selectAccrualDestination(value: number | string | null): void {
    this.accrualDestinationId.set(value === null || value === '' ? null : Number(value));
  }

  private loadFacilityPrice(): void {
    const facilityId = this.selectedFacilityId();
    const startDate = this.selectedServiceDate();
    const endDate = this.selectedServiceEndDate();
    const serviceDates = this.selectedServiceDates();

    this.facilityPrice.set(null);
    this.facilityPrices.set([]);
    this.priceError.set('');

    if (!facilityId || serviceDates.length === 0) {
      this.priceLoading.set(false);
      return;
    }

    this.priceLoading.set(true);

    forkJoin(serviceDates.map(date => this.facilityPriceService.getPriceForDate(facilityId, date)))
      .subscribe({
        next: responses => {
          if (
            this.selectedFacilityId() !== facilityId ||
            this.selectedServiceDate() !== startDate ||
            this.selectedServiceEndDate() !== endDate
          ) {
            return;
          }

          const prices = responses.map(response => Number(response.price));
          this.facilityPrices.set(prices);
          this.facilityPrice.set(prices[0] ?? null);
          this.priceLoading.set(false);
        },
        error: () => {
          if (
            this.selectedFacilityId() !== facilityId ||
            this.selectedServiceDate() !== startDate ||
            this.selectedServiceEndDate() !== endDate
          ) {
            return;
          }

          this.facilityPrice.set(null);
          this.priceLoading.set(false);
          this.priceError.set(
            'Для цієї послуги немає ціни на одну або кілька дат періоду.'
          );
        }
      });
  }

  openFolioDetails(folio: FolioResponse): void {
    this.selectedFolioId.set(folio.id);
    this.error.set('');
    this.success.set('');
    this.loadFolioPayerBalance(folio.payerId ?? this.primaryGuestId(), this.hotelId());
    this.folioDetailsOpen.set(true);
  }

  closeFolioDetails(): void {
    if (!this.saving()) this.folioDetailsOpen.set(false);
  }

  onFolioPayerChanged(profileId: number | null): void {
    this.loadFolioPayerBalance(profileId, this.hotelId());
  }

  saveFolioParties(folio: FolioResponse, request: FolioPartiesRequest): void {
    if (this.saving()) return;
    if (![request.recipientId, request.payerId, request.reservationId].every(id => typeof id === 'number' && Number.isInteger(id) && id > 0)) {
      this.error.set('Вкажи коректні ID одержувача та платника.');
      return;
    }

    this.saving.set(true);
    this.error.set('');
    this.folioService.updateParties(folio.id, request).subscribe({
      next: updatedFolio => {
        this.setFolioData(this.folios().map(item => item.id === updatedFolio.id ? updatedFolio : item));
        this.refreshFolios();
        this.success.set('Одержувача та платника рахунку збережено.');
        this.saving.set(false);
      },
      error: error => {
        this.saving.set(false);
        this.error.set(error?.error?.message || 'Не вдалося зберегти одержувача та платника.');
      }
    });
  }

  isAccrualSelected(id: number): boolean {
    return this.selectedAccrualIds().includes(id);
  }

  isFolioSelected(id: number): boolean {
    return this.selectedFolioIds().includes(id);
  }

  toggleFolioSelection(id: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.selectedFolioIds.update(ids => checked
      ? Array.from(new Set([...ids, id]))
      : ids.filter(selectedId => selectedId !== id));
  }

  canSelectFolioForConsolidation(folio: FolioResponse): boolean {
    return folio.status === FolioStatus.OPEN && !folio.groupBookingId;
  }

  consolidateSelectedToNewFolio(): void {
    const reservationId = this.reservationId();
    const folioIds = this.selectedFolioIds();
    const accrualIds = this.selectedAccrualIds();
    if (!reservationId || folioIds.length === 0 || this.saving()) return;

    this.saving.set(true);
    this.error.set('');
    this.success.set('');

    this.folioService.consolidate({
      reservationId,
      folioIds,
      accrualIds
    }).subscribe({
      next: folio => {
        this.selectedFolioIds.set([]);
        this.selectedAccrualIds.set([]);
        this.selectedFolioId.set(folio.id);
        this.success.set(`Рахунки об’єднано у новий рахунок №${folio.id}.`);
        this.refreshFolios();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося об’єднати рахунки.');
      }
    });
  }

  toggleAccrualSelection(id: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.selectedAccrualIds.update(ids => checked
      ? Array.from(new Set([...ids, id]))
      : ids.filter(selectedId => selectedId !== id));
  }

  toggleAllAccrualSelection(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const ids = this.selectableAccrualIds();
    this.selectedAccrualIds.update(selected => checked
      ? Array.from(new Set([...selected.filter(id => ids.includes(id)), ...ids]))
      : selected.filter(id => !ids.includes(id)));
  }

  cancelAccrual(accrual: AccrualResponse): void {
    if (this.saving() || !window.confirm(`Анулювати нарахування «${accrual.name}»?`)) return;
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.accrualService.cancel(accrual.id).subscribe({
      next: () => {
        this.selectedAccrualIds.update(ids => ids.filter(id => id !== accrual.id));
        this.success.set('Нарахування анульовано.');
        this.refreshFolios();
      },
      error: error => {
        this.saving.set(false);
        this.error.set(error?.error?.message || 'Не вдалося анулювати нарахування.');
      }
    });
  }

  reactivateAccrual(accrual: AccrualResponse): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.accrualService.reactivate(accrual.id).subscribe({
      next: () => {
        this.success.set('Нарахування знову активне.');
        this.refreshFolios();
      },
      error: error => {
        this.saving.set(false);
        this.error.set(error?.error?.message || 'Не вдалося активувати нарахування.');
      }
    });
  }

  openFolioForm(): void {
    if (this.selectedAccrualIds().length === 0) return;
    this.folioFormOpen.set(true);
  }

  closeFolioForm(): void {
    if (!this.saving()) this.folioFormOpen.set(false);
  }

  createFolioWithSelectedAccruals(parties: FolioPartiesRequest): void {
    const hotelId = this.hotelId();
    const reservationId = this.reservationId();
    const accrualIds = this.selectedAccruals().map(accrual => accrual.id);
    if (!hotelId || !reservationId || accrualIds.length === 0 || this.saving()) return;

    if ([parties.recipientId, parties.payerId, parties.reservationId].some(id =>
      id === null || !Number.isInteger(id) || id <= 0
    )) {
      this.error.set('Вкажи коректні ID одержувача та платника.');
      return;
    }

    const request: FolioRequest = {
      hotelId,
      reservationId: parties.reservationId,
      recipientId: parties.recipientId,
      payerId: parties.payerId,
      serviceProviderId: parties.serviceProviderId
    };

    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.folioService.create(request).subscribe({
      next: folio => this.folioService.attachAccruals(folio.id, accrualIds).subscribe({
        next: () => this.folioService.getById(folio.id).subscribe({
          next: createdFolio => {
            this.folioFormOpen.set(false);
            this.selectedAccrualIds.set([]);
            this.setFolioData([...this.folios(), createdFolio]);
            this.success.set(`Створено рахунок №${createdFolio.id} та додано вибрані нарахування.`);
            this.refreshFolios();
          },
          error: () => {
            this.folioFormOpen.set(false);
            this.selectedAccrualIds.set([]);
            this.success.set(`Рахунок №${folio.id} створено й нарахування прив’язано.`);
            this.refreshFolios();
          }
        }),
        error: () => {
          this.saving.set(false);
          this.error.set(`Рахунок №${folio.id} створено, але вибрані нарахування не вдалося прив’язати. Їх можна вибрати й прив’язати пізніше.`);
          this.refreshFolios();
        }
      }),
      error: () => {
        this.saving.set(false);
        this.error.set('Не вдалося створити рахунок. Перевір дані й повтори спробу.');
      }
    });
  }

  attachSelectedAccrualsToFolio(): void {
    const folio = this.selectedFolio();
    const accrualIds = this.selectedAccruals().map(accrual => accrual.id);
    if (!folio || accrualIds.length === 0 || this.saving()) return;

    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.folioService.attachAccruals(folio.id, accrualIds).subscribe({
      next: () => {
        this.selectedAccrualIds.set([]);
        this.success.set(`Вибрані нарахування додано до рахунку №${folio.id}.`);
        this.refreshFolios();
      },
      error: error => {
        this.saving.set(false);
        this.error.set(error?.error?.message || 'Не вдалося додати вибрані нарахування до рахунку.');
      }
    });
  }

  closeFolio(folio: FolioResponse): void {
    if (this.saving() || !window.confirm(`Закрити рахунок №${folio.id}?`)) return;
    this.saving.set(true);
    this.error.set('');
    this.folioService.close(folio.id).subscribe({
      next: () => {
        this.folioDetailsOpen.set(false);
        this.success.set(`Рахунок №${folio.id} закрито.`);
        this.refreshFolios();
      },
      error: error => {
        this.saving.set(false);
        this.error.set(error?.error?.message || 'Не вдалося закрити рахунок. Спочатку перевір його баланс.');
      }
    });
  }

  reopenFolio(folio: FolioResponse): void {
    if (this.saving()) return;
    const reason = window.prompt(`Вкажи причину повторного відкриття рахунку №${folio.id}:`);
    if (!reason?.trim()) return;
    const request: FolioReopenRequest = { reason: reason.trim() };
    this.saving.set(true);
    this.error.set('');
    this.folioService.reopen(folio.id, request).subscribe({
      next: () => {
        this.success.set(`Рахунок №${folio.id} повторно відкрито.`);
        this.refreshFolios();
      },
      error: error => {
        this.saving.set(false);
        this.error.set(error?.error?.message || 'Не вдалося повторно відкрити рахунок.');
      }
    });
  }

  deleteFolio(folio: FolioResponse): void {
    if (this.saving() || folio.accruals.length > 0 || folio.payments.length > 0) return;
    if (!window.confirm(`Видалити порожній рахунок №${folio.id}?`)) return;
    this.saving.set(true);
    this.error.set('');
    this.folioService.delete(folio.id).subscribe({
      next: () => {
        this.folioDetailsOpen.set(false);
        this.success.set(`Рахунок №${folio.id} видалено.`);
        this.refreshFolios();
      },
      error: error => {
        this.saving.set(false);
        this.error.set(error?.error?.message || 'Не вдалося видалити рахунок.');
      }
    });
  }

  addAccrual(): void {
    const reservationId = this.reservationId();
    const facilityId = this.selectedFacilityId();
    const serviceDates = this.selectedServiceDates();
    const destinationFolioId = this.accrualDestinationId();

    if (!reservationId || !facilityId || this.saving()) {
      return;
    }

    if (serviceDates.length === 0) {
      this.error.set('Вкажи коректний період надання послуги.');
      return;
    }

    if (this.facilityPrices().length !== serviceDates.length || this.facilityPrices().some(price => !Number.isFinite(price) || price <= 0)) {
      this.error.set('Неможливо додати послугу: перевір чинні ціни для всього періоду.');
      return;
    }

    if (!Number.isInteger(this.quantity) || this.quantity < 1) {
      this.error.set('Кількість має бути цілим числом від 1.');
      return;
    }

    this.saving.set(true);
    this.error.set('');
    this.success.set('');

    let createdCount = 0;
    const batchFingerprint = JSON.stringify([
      reservationId, facilityId, destinationFolioId, this.quantity, serviceDates
    ]);
    if (this.pendingAccrualBatch?.fingerprint !== batchFingerprint) {
      this.pendingAccrualBatch = { fingerprint: batchFingerprint, key: crypto.randomUUID() };
    }
    const batchKey = this.pendingAccrualBatch.key;
    from(serviceDates).pipe(
      concatMap(serviceDate => this.accrualService.create({
        facilityId,
        reservationId,
        serviceDate,
        quantity: this.quantity,
        idempotencyKey: `${batchKey}:${serviceDate}`,
        ...(destinationFolioId === null ? {} : { folioId: destinationFolioId })
      } satisfies AccrualRequest).pipe(tap(() => createdCount++))),
      toArray()
    ).subscribe({
      next: () => {
        this.pendingAccrualBatch = null;
        this.quantity = 1;
        this.success.set(destinationFolioId === null
          ? `Додано ${createdCount} нарахувань до списку «Нарахування».`
          : `Додано ${createdCount} нарахувань до рахунку №${destinationFolioId}.`);
        this.refreshFolios();
      },
      error: () => {
        this.error.set(createdCount > 0
          ? `Додано ${createdCount} із ${serviceDates.length} нарахувань; решту не вдалося створити.`
          : 'Не вдалося додати нарахування. Перевір послугу, період та ціни.');
        this.refreshFolios();
      }
    });
  }

  addPayment(folio: FolioResponse, request: PaymentRequest): void {
    if (this.saving()) return;
    if (!Number.isFinite(request.amount) || request.amount <= 0) {
      this.error.set('Вкажи суму платежу, більшу за нуль.');
      this.success.set('');
      return;
    }

    if (request.amount > Number(folio.balance)) {
      this.error.set(
        'Сума платежу не може перевищувати поточний баланс рахунку.'
      );
      this.success.set('');
      return;
    }

    if (request.method === PaymentMethod.BALANCE) {
      this.addBalancePayment(folio, request);
      return;
    }

    this.saving.set(true);
    this.error.set('');
    this.success.set('');

    this.paymentService.create(request).subscribe({
      next: () => {
        this.success.set('Платіж успішно додано.');
        this.refreshFolios();
      },
      error: error => {
        this.saving.set(false);
        this.error.set(error?.error?.message || error?.message || 'Не вдалося додати платіж. Перевірте стан рахунку, касу та відкриту касову зміну.');
      }
    });
  }

  private addBalancePayment(folio: FolioResponse, request: PaymentRequest): void {
    const payerId = folio.payerId ?? this.primaryGuestId();
    const hotelId = this.hotelId();
    if (payerId === null || hotelId === null) {
      this.error.set('Для оплати з авансу потрібно вказати платника рахунку.');
      this.success.set('');
      return;
    }

    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.balanceAccountService.payFolioFromProfileBalance(
      payerId,
      hotelId,
      folio.id,
      { amount: request.amount, description: request.description, idempotencyKey: request.idempotencyKey } satisfies BalanceOperationRequest
    ).subscribe({
      next: () => {
        this.success.set('Платіж з авансового рахунку успішно додано.');
        this.loadGuestBalanceAccounts(this.primaryGuestId(), this.hotelId());
        this.refreshFolios();
      },
      error: error => {
        this.saving.set(false);
        this.error.set(this.getBalancePaymentError(error, payerId, request.amount));
      }
    });
  }

  private getBalancePaymentError(error: HttpErrorResponse, payerId: number, amount: number): string {
    const message = String(error?.error?.message ?? error?.message ?? '');
    if (message.includes('Insufficient balance')) {
      return `На активному авансі платника №${payerId} недостатньо коштів для оплати ${amount.toFixed(2)} ₴. Перевірте, на який профайл зараховано депозит, або змініть платника рахунку.`;
    }
    if (message.includes('does not belong to the folio payer')) {
      return `Аванс має належати платнику рахунку №${payerId}. Отримувач послуги може мати інший профайл.`;
    }
    if (message.includes('Cannot pay a closed folio')) {
      return 'Цей рахунок уже закритий. Відкрийте його повторно, перш ніж реєструвати оплату.';
    }
    if (message.includes('Folio has no outstanding balance')) {
      return 'На рахунку вже немає суми до сплати. Оновіть дані рахунку.';
    }
    if (error?.status === 404) {
      return 'Сервер не знайшов маршрут оплати з авансу. Перезапустіть бекенд і повторіть спробу.';
    }
    return message || 'Не вдалося провести оплату з авансового рахунку.';
  }

  private loadFolioPayerBalance(profileId: number | null, hotelId: number | null): void {
    const requestSequence = ++this.payerBalanceRequestSequence;
    this.folioPayerBalance.set(0);
    if (profileId === null || hotelId === null) return;

    this.balanceAccountService.getByProfileAndHotel(profileId, hotelId).pipe(
      catchError(() => of(null as BalanceAccountResponse | null))
    ).subscribe(account => {
      if (requestSequence !== this.payerBalanceRequestSequence) return;
      this.folioPayerBalance.set(account?.status === BalanceAccountStatus.ACTIVE
        ? Number(account.balance ?? 0)
        : 0);
    });
  }

  private loadGuestBalanceAccounts(profileId: number | null, hotelId: number | null, routeRequestVersion?: number): void {
    const requestVersion = ++this.guestAccountsRequestVersion;
    if (profileId === null || hotelId === null) {
      this.guestBalanceAccounts.set([]);
      return;
    }
    this.balanceAccountService.getAllByProfileAndHotel(profileId, hotelId).pipe(
      catchError(() => of([] as BalanceAccountResponse[]))
    ).subscribe(accounts => {
      if (requestVersion !== this.guestAccountsRequestVersion) return;
      if (routeRequestVersion !== undefined && routeRequestVersion !== this.routeRequestVersion) return;
      this.guestBalanceAccounts.set(accounts ?? []);
    });
  }

  trackAccrual(_: number, accrual: AccrualResponse): number {
    return accrual.id;
  }

  trackFacility(_: number, facility: FacilityResponse): number {
    return facility.id;
  }

  trackFolio(_: number, folio: FolioResponse): number {
    return folio.id;
  }

  private setFolioData(folios: FolioResponse[]): void {
    this.folios.set(folios);
    const destinationId = this.accrualDestinationId();
    if (destinationId !== null && !folios.some(folio => folio.id === destinationId && folio.status === FolioStatus.OPEN)) {
      this.accrualDestinationId.set(null);
    }

    const currentSelectedId = this.selectedFolioId();
    const currentStillOpen = folios.some(
      folio =>
        folio.id === currentSelectedId &&
        folio.status === FolioStatus.OPEN
    );

    if (!currentStillOpen) {
      this.selectedFolioId.set(
        folios.find(folio => folio.status === FolioStatus.OPEN)?.id ?? null
      );
    }

    const selectedFolio = folios.find(folio => folio.id === this.selectedFolioId());
    if (selectedFolio) {
      this.loadFolioPayerBalance(selectedFolio.payerId ?? this.primaryGuestId(), this.hotelId());
    }
  }

  private refreshFolios(): void {
    const reservationId = this.reservationId();

    if (!reservationId) {
      this.saving.set(false);
      return;
    }

    forkJoin({
      folios: this.folioService.getByReservationId(reservationId),
      unassigned: this.accrualService
        .getUnassignedByReservationId(reservationId)
        .pipe(catchError(() => {
          this.unassignedError.set('Не вдалося оновити нарахування, ще не прив’язані до рахунку.');
          return of([] as AccrualResponse[]);
        }))
    }).subscribe({
      next: data => {
        this.setFolioData(data.folios ?? []);
        this.unassignedAccruals.set(data.unassigned ?? []);
        this.saving.set(false);
      },
      error: () => {
        this.saving.set(false);
        this.error.set(
          'Операцію виконано, але не вдалося оновити дані рахунків.'
        );
      }
    });
  }

  private getLocalDate(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private formatIsoDate(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  private formatServiceDate(iso: string): string {
    const [year, month, day] = iso.split('-');
    return `${day}.${month}.${year}`;
  }

  private getDateRange(start: string, end: string): string[] {
    if (!start || !end || end < start) return [];
    const dates: string[] = [];
    const [year, month, day] = start.split('-').map(Number);
    const cursor = new Date(year, month - 1, day);
    const [endYear, endMonth, endDay] = end.split('-').map(Number);
    const final = new Date(endYear, endMonth - 1, endDay);
    while (cursor <= final) {
      dates.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`);
      cursor.setDate(cursor.getDate() + 1);
    }
    return dates;
  }
}

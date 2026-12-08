import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, Input, OnChanges, signal, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';

import { AccrualRequest } from '../../../../core/models/billing/accrual-request.model';
import { AccrualResponse } from '../../../../core/models/billing/accrual-response.model';
import { BalanceAccountResponse } from '../../../../core/models/billing/balance-account-response.model';
import { FacilityResponse } from '../../../../core/models/billing/facility-response.model';
import { FolioPartiesRequest } from '../../../../core/models/billing/folio-parties-request.model';
import { FolioResponse } from '../../../../core/models/billing/folio-response.model';
import { PaymentRequest } from '../../../../core/models/billing/payment-request.model';
import { BalanceAccountStatus } from '../../../../core/models/enums/balance-account-status.enum';
import { FolioStatus } from '../../../../core/models/enums/folio-status.enum';
import { LegalEntityResponse } from '../../../../core/models/legal-entity-response.model';
import { CompanyResponse } from '../../../../core/models/company-response.model';
import { ProfileResponse } from '../../../../core/models/profile/profile-response.model';
import { GroupAccrualItem, GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { ReservationResponse } from '../../../../core/models/reservation/reservation-response.model';
import { AccrualService } from '../../../../core/services/accrual.service';
import { BalanceAccountService } from '../../../../core/services/balance-account.service';
import { CompanyService } from '../../../../core/services/company.service';
import { FacilityPriceService } from '../../../../core/services/facility-price.service';
import { FacilityService } from '../../../../core/services/facility.service';
import { FolioService } from '../../../../core/services/folio.service';
import { GroupBookingService } from '../../../../core/services/group-booking.service';
import { LegalEntityService } from '../../../../core/services/legal-entity.service';
import { PaymentService } from '../../../../core/services/payment.service';
import { ProfileService } from '../../../../core/services/profile.service';
import { FolioDetails } from '../../../../shared/folio-details/folio-details';
import { AccrualBillingPanels } from '../../../reservation-details/tabs/accrual-tab/accrual-billing-panels';
import { DatePicker } from '../../../../shared/date-picker/date-picker';

@Component({
  selector: 'app-accruals-tab',
  standalone: true,
  imports: [FormsModule, CurrencyPipe, AccrualBillingPanels, FolioDetails, DatePicker],
  templateUrl: './accruals-tab.html',
  styleUrl: './accruals-tab.scss'
})
export class AccrualsTab implements OnChanges {
  @Input() group: GroupBookingDetails | null = null;
  private pendingAccrualAttempt: { fingerprint: string; key: string } | null = null;

  private readonly groupsApi = inject(GroupBookingService);
  private readonly facilityService = inject(FacilityService);
  private readonly facilityPriceService = inject(FacilityPriceService);
  private readonly accrualService = inject(AccrualService);
  private readonly folioService = inject(FolioService);
  private readonly paymentService = inject(PaymentService);
  private readonly legalEntityService = inject(LegalEntityService);
  private readonly companyService = inject(CompanyService);
  private readonly profileService = inject(ProfileService);
  private readonly balanceAccountService = inject(BalanceAccountService);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly priceError = signal('');
  readonly unassignedError = signal('');

  readonly folios = signal<FolioResponse[]>([]);
  readonly groupAccruals = signal<GroupAccrualItem[]>([]);
  readonly facilities = signal<FacilityResponse[]>([]);
  readonly legalEntities = signal<LegalEntityResponse[]>([]);
  readonly companies = signal<CompanyResponse[]>([]);
  readonly profiles = signal<ProfileResponse[]>([]);
  readonly folioPayerBalance = signal(0);
  readonly selectedFacilityId = signal<number | null>(null);
  readonly facilityPrice = signal<number | null>(null);
  readonly priceLoading = signal(false);
  readonly selectedFolioId = signal<number | null>(null);
  readonly selectedFolioIds = signal<number[]>([]);
  readonly selectedAccrualIds = signal<number[]>([]);
  readonly folioDetailsOpen = signal(false);

  quantity = 1;
  serviceDate = this.getLocalDate();

  readonly reservations = computed<ReservationResponse[]>(() =>
    (this.group?.reservations ?? []).map(item => item.reservation)
  );
  readonly selectedFacility = computed(() =>
    this.facilities().find(facility => facility.id === this.selectedFacilityId()) ?? null
  );
  readonly openFolios = computed(() => this.folios().filter(folio => folio.status === FolioStatus.OPEN));
  readonly closedFolios = computed(() => this.folios().filter(folio => folio.status === FolioStatus.CLOSED));
  readonly selectedFolio = computed(() =>
    this.openFolios().find(folio => folio.id === this.selectedFolioId()) ?? this.openFolios()[0] ?? null
  );
  readonly detailFolio = computed(() =>
    this.folios().find(folio => folio.id === this.selectedFolioId()) ?? null
  );
  readonly accruals = computed(() => this.groupAccruals().filter(accrual => accrual.active && accrual.folioId === null));
  readonly cancelledAccruals = computed(() => this.groupAccruals().filter(accrual => !accrual.active));
  readonly selectableAccrualIds = computed(() => this.accruals().map(accrual => accrual.id));
  readonly selectedAccruals = computed(() => {
    const ids = new Set(this.selectedAccrualIds());
    return this.accruals().filter(accrual => ids.has(accrual.id));
  });
  readonly selectedAccrualTotal = computed(() =>
    this.selectedAccruals().reduce((sum, accrual) => sum + Number(accrual.amount ?? 0), 0)
  );
  readonly allAccrualsSelected = computed(() =>
    this.selectableAccrualIds().length > 0 &&
    this.selectableAccrualIds().every(id => this.selectedAccrualIds().includes(id))
  );
  readonly estimatedTotal = computed(() => Number(this.facilityPrice() ?? 0) * Number(this.quantity || 0));
  readonly totalAmount = computed(() =>
    this.folios().reduce((total, folio) => total + Number(folio.totalAmount ?? 0), 0) +
    this.accruals().reduce((total, accrual) => total + Number(accrual.amount ?? 0), 0)
  );
  readonly paidAmount = computed(() =>
    this.folios().reduce((total, folio) => total + Number(folio.paidAmount ?? 0), 0)
  );
  readonly balance = computed(() =>
    this.folios().reduce((total, folio) => total + Number(folio.balance ?? 0), 0)
  );

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['group'] || !this.group) return;
    this.selectedFolioId.set(null);
    this.selectedFolioIds.set([]);
    this.selectedAccrualIds.set([]);
    this.folioDetailsOpen.set(false);
    this.loadData();
  }

  loadData(): void {
    const group = this.group;
    if (!group) return;

    this.loading.set(true);
    this.error.set('');
    this.unassignedError.set('');
    const hotelId = group.group.hotelId;
    const reservationIds = [...new Set((group.reservations ?? []).map(item => item.reservation.id))];
    const reservationFolios$ = reservationIds.length
      ? forkJoin(reservationIds.map(id =>
          this.folioService.getByReservationId(id).pipe(catchError(() => of([] as FolioResponse[])))
        ))
      : of([] as FolioResponse[][]);

    forkJoin({
      groupFolios: this.groupsApi.getGroupFolios(group.group.id),
      reservationFolios: reservationFolios$,
      accruals: this.groupsApi.getGroupAccruals(group.group.id),
      facilities: hotelId
        ? this.facilityService.getActiveByHotelId(hotelId).pipe(catchError(() => of([] as FacilityResponse[])))
        : of([] as FacilityResponse[]),
      legalEntities: hotelId
        ? this.legalEntityService.getByHotelId(hotelId).pipe(catchError(() => of([] as LegalEntityResponse[])))
        : of([] as LegalEntityResponse[]),
      companies: this.companyService.getAll().pipe(catchError(() => of([] as CompanyResponse[]))),
      profiles: this.profileService.getAll().pipe(catchError(() => of([] as ProfileResponse[])))
    }).subscribe({
      next: ({ groupFolios, reservationFolios, accruals, facilities, legalEntities, companies, profiles }) => {
        const allFolios = [...(groupFolios ?? []), ...reservationFolios.flat()]
          .filter((folio, index, list) => list.findIndex(item => item.id === folio.id) === index)
          .sort((a, b) => a.id - b.id);
        this.folios.set(allFolios);
        this.groupAccruals.set(accruals ?? []);
        this.facilities.set(facilities ?? []);
        this.legalEntities.set(legalEntities ?? []);
        this.companies.set(companies ?? []);
        this.profiles.set(profiles ?? []);
        if (!this.openFolios().some(folio => folio.id === this.selectedFolioId()) && !this.folioDetailsOpen()) {
          this.selectedFolioId.set(this.openFolios()[0]?.id ?? null);
        }
        const openIds = new Set(this.openFolios().map(f => f.id));
        this.selectedFolioIds.set(this.selectedFolioIds().filter(id => openIds.has(id)));
        this.selectedAccrualIds.set(this.selectedAccrualIds().filter(id =>
          accruals.some(accrual => accrual.id === id && accrual.active && accrual.folioId === null)
        ));
        if (!this.selectedFacilityId() && this.facilities().length) {
          this.selectedFacilityId.set(this.facilities()[0].id);
        }
        this.loading.set(false);
        this.loadPrice();
      },
      error: err => {
        this.loading.set(false);
        this.error.set(err?.error?.message || 'Не вдалося завантажити нарахування та рахунки групи.');
      }
    });
  }

  selectFacility(id: number | null): void {
    this.selectedFacilityId.set(id);
    this.loadPrice();
  }

  onServiceDateChange(value: string): void {
    this.serviceDate = value;
    this.loadPrice();
  }

  private loadPrice(): void {
    const facilityId = this.selectedFacilityId();
    if (!facilityId || !this.serviceDate) {
      this.facilityPrice.set(null);
      return;
    }
    this.priceLoading.set(true);
    this.priceError.set('');
    this.facilityPriceService.getPriceForDate(facilityId, this.serviceDate).subscribe({
      next: result => {
        this.facilityPrice.set(Number(result.price));
        this.priceLoading.set(false);
      },
      error: err => {
        this.facilityPrice.set(null);
        this.priceError.set(err?.error?.message || 'Для послуги немає ціни на вибрану дату.');
        this.priceLoading.set(false);
      }
    });
  }

  addAccrual(): void {
    const group = this.group;
    const facilityId = this.selectedFacilityId();
    const folio = this.selectedFolio();
    if (!group || !facilityId || !folio || this.saving()) return;
    if (!Number.isInteger(this.quantity) || this.quantity <= 0) {
      this.error.set('Кількість має бути цілим числом більше нуля.');
      return;
    }
    if (this.facilityPrice() === null || this.facilityPrice()! <= 0) {
      this.error.set('Перевірте наявність ціни для послуги на вибрану дату.');
      return;
    }

    const fingerprint = JSON.stringify([group.group.id, facilityId, folio.id, this.serviceDate, this.quantity]);
    if (this.pendingAccrualAttempt?.fingerprint !== fingerprint) {
      this.pendingAccrualAttempt = { fingerprint, key: crypto.randomUUID() };
    }
    const request: AccrualRequest = {
      facilityId,
      folioId: folio.id,
      serviceDate: this.serviceDate,
      quantity: this.quantity,
      idempotencyKey: this.pendingAccrualAttempt.key
    };
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.accrualService.create(request).subscribe({
      next: accrual => {
        this.pendingAccrualAttempt = null;
        this.success.set(`Нарахування «${accrual.name}» додано до рахунку №${folio.id}.`);
        this.quantity = 1;
        this.saving.set(false);
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося створити нарахування.');
      }
    });
  }

  isAccrualSelected(id: number): boolean {
    return this.selectedAccrualIds().includes(id);
  }

  toggleAccrualSelection(id: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const current = new Set(this.selectedAccrualIds());
    if (checked) current.add(id);
    else current.delete(id);
    this.selectedAccrualIds.set([...current]);
  }

  toggleAllAccrualSelection(event: Event): void {
    this.selectedAccrualIds.set((event.target as HTMLInputElement).checked ? this.selectableAccrualIds() : []);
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
    return folio.status === FolioStatus.OPEN;
  }

  consolidateSelectedToNewFolio(): void {
    const groupId = this.group?.group.id;
    const folioIds = this.selectedFolioIds();
    const accrualIds = this.selectedAccrualIds();
    if (!groupId || folioIds.length === 0 || this.saving()) return;

    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.groupsApi.consolidateFolios(groupId, { folioIds, accrualIds }).subscribe({
      next: folio => {
        this.saving.set(false);
        this.selectedFolioIds.set([]);
        this.selectedAccrualIds.set([]);
        this.selectedFolioId.set(folio.id);
        this.success.set(`Рахунки об’єднано у новий рахунок групи №${folio.id}.`);
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося об’єднати рахунки.');
      }
    });
  }

  attachSelectedAccrualsToFolio(): void {
    const groupId = this.group?.group.id;
    const folio = this.selectedFolio();
    const ids = this.selectedAccrualIds();
    if (!groupId || !folio || !ids.length || this.saving()) return;
    this.runTransfer(ids, folio.id, `Вибрані нарахування додано до рахунку №${folio.id}.`);
  }

  openFolioForm(): void {
    const groupId = this.group?.group.id;
    const ids = this.selectedAccrualIds();
    if (!groupId || !ids.length || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.groupsApi.createGroupFolio(groupId).subscribe({
      next: folio => this.groupsApi.transferAccruals(groupId, {
        accrualIds: ids,
        targetFolioId: folio.id,
        returnToGuest: false
      }).subscribe({
        next: () => {
          this.saving.set(false);
          this.selectedAccrualIds.set([]);
          this.selectedFolioId.set(folio.id);
          this.success.set(`Створено відкритий рахунок №${folio.id} і перенесено ${ids.length} нарахувань.`);
          this.loadData();
        },
        error: err => {
          this.saving.set(false);
          this.error.set(err?.error?.message || `Рахунок №${folio.id} створено, але нарахування не перенесено.`);
          this.loadData();
        }
      }),
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося створити рахунок групи.');
      }
    });
  }

  private runTransfer(ids: number[], targetFolioId: number, message: string): void {
    const groupId = this.group?.group.id;
    if (!groupId) return;
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.groupsApi.transferAccruals(groupId, { accrualIds: ids, targetFolioId, returnToGuest: false }).subscribe({
      next: () => {
        this.saving.set(false);
        this.selectedAccrualIds.set([]);
        this.success.set(message);
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося перенести нарахування.');
      }
    });
  }

  cancelAccrual(accrual: AccrualResponse): void {
    if (!confirm(`Анулювати нарахування «${accrual.name}» на суму ${accrual.amount} ₴?`)) return;
    this.saving.set(true);
    this.accrualService.delete(accrual.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.success.set(`Нарахування «${accrual.name}» анульовано.`);
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося анулювати нарахування.');
      }
    });
  }

  reactivateAccrual(accrual: AccrualResponse): void {
    this.saving.set(true);
    this.accrualService.reactivate(accrual.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.success.set(`Нарахування «${accrual.name}» відновлено.`);
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося відновити нарахування.');
      }
    });
  }

  openFolioDetails(folio: FolioResponse): void {
    this.selectedFolioId.set(folio.id);
    this.folioDetailsOpen.set(true);
    this.onFolioPayerChanged(folio.payerId);
  }

  closeFolioDetails(): void {
    this.folioDetailsOpen.set(false);
  }

  onFolioPayerChanged(payerId: number | null): void {
    const hotelId = this.group?.group.hotelId;
    if (!payerId || !hotelId) {
      this.folioPayerBalance.set(0);
      return;
    }
    this.balanceAccountService.getAllByProfileAndHotel(payerId, hotelId).pipe(
      catchError(() => of([] as BalanceAccountResponse[]))
    ).subscribe(accounts => {
      const total = accounts
        .filter(account => account.status === BalanceAccountStatus.ACTIVE)
        .reduce((sum, account) => sum + Number(account.balance ?? 0), 0);
      this.folioPayerBalance.set(total);
    });
  }

  saveFolioParties(folio: FolioResponse, request: FolioPartiesRequest): void {
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.folioService.updateParties(folio.id, request).subscribe({
      next: () => {
        this.saving.set(false);
        this.success.set(`Дані рахунку №${folio.id} оновлено.`);
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося оновити сторони рахунку.');
      }
    });
  }

  addPayment(folio: FolioResponse, request: PaymentRequest): void {
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.paymentService.create(request).subscribe({
      next: () => {
        this.saving.set(false);
        this.success.set(`Оплату для рахунку №${folio.id} зареєстровано.`);
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося зареєструвати оплату.');
      }
    });
  }

  closeFolio(folio: FolioResponse): void {
    if (Number(folio.balance) !== 0) {
      this.error.set('Неможливо закрити рахунок із ненульовим залишком.');
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.folioService.close(folio.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.success.set(`Рахунок №${folio.id} закрито.`);
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося закрити рахунок.');
      }
    });
  }

  reopenFolio(folio: FolioResponse): void {
    const reason = window.prompt(`Причина повторного відкриття рахунку №${folio.id}:`, 'Коригування рахунку');
    if (!reason || !reason.trim()) return;
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.folioService.reopen(folio.id, { reason: reason.trim() }).subscribe({
      next: () => {
        this.saving.set(false);
        this.success.set(`Рахунок №${folio.id} знову відкрито.`);
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося повторно відкрити рахунок.');
      }
    });
  }

  deleteFolio(folio: FolioResponse): void {
    if (!confirm(`Видалити порожній рахунок №${folio.id}?`)) return;
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.folioService.delete(folio.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.folioDetailsOpen.set(false);
        this.success.set(`Рахунок №${folio.id} видалено.`);
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося видалити рахунок.');
      }
    });
  }

  folioAccruals(folio: FolioResponse): AccrualResponse[] {
    return (folio.accruals ?? []).filter(accrual => accrual.active);
  }

  trackAccrual(_: number, accrual: AccrualResponse): number { return accrual.id; }
  trackFolio(_: number, folio: FolioResponse): number { return folio.id; }

  private getLocalDate(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
  }
}

import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, Input, OnChanges, OnInit, signal, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { FolioResponse } from '../../../../core/models/billing/folio-response.model';
import { AccrualResponse } from '../../../../core/models/billing/accrual-response.model';
import { FacilityResponse } from '../../../../core/models/billing/facility-response.model';
import { PaymentMethod } from '../../../../core/models/enums/payment-method.enum';
import { FolioStatus } from '../../../../core/models/enums/folio-status.enum';
import { GroupBookingService } from '../../../../core/services/group-booking.service';
import { FacilityService } from '../../../../core/services/facility.service';
import { FacilityPriceService } from '../../../../core/services/facility-price.service';
import { AccrualService } from '../../../../core/services/accrual.service';
import { PaymentService } from '../../../../core/services/payment.service';
import { FolioService } from '../../../../core/services/folio.service';
import { PaymentModal } from './payment-modal';
import { PaymentHistory } from './payment-history';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

@Component({
  selector: 'app-bill-tab',
  standalone: true,
  imports: [FormsModule, CurrencyPipe, DatePipe, PaymentModal, PaymentHistory],
  templateUrl: './bill-tab.html',
  styleUrl: './bill-tab.scss'
})
export class BillTab implements OnInit, OnChanges {
  @Input() group: GroupBookingDetails | null = null;
  @Input() requestedFolioId: number | null = null;

  private readonly groupsApi = inject(GroupBookingService);
  private readonly facilityService = inject(FacilityService);
  private readonly facilityPriceService = inject(FacilityPriceService);
  private readonly accrualService = inject(AccrualService);
  private readonly paymentService = inject(PaymentService);
  private readonly folioService = inject(FolioService);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly priceLoading = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly priceError = signal('');

  readonly folios = signal<FolioResponse[]>([]);
  readonly selectedFolioId = signal<number | null>(null);

  // Selected folio computed
  readonly selectedFolio = computed(() => {
    const list = this.folios();
    const id = this.selectedFolioId();
    if (id) {
      const found = list.find(f => f.id === id);
      if (found) return found;
    }
    return list.length ? list[0] : null;
  });

  readonly openFolios = computed(() => this.folios().filter(f => f.status === FolioStatus.OPEN));
  readonly closedFolios = computed(() => this.folios().filter(f => f.status === FolioStatus.CLOSED));

  // Active accruals in selected folio
  readonly activeAccruals = computed(() => {
    const folio = this.selectedFolio();
    return (folio?.accruals ?? []).filter(a => a.active);
  });

  // Cancelled accruals in selected folio
  readonly cancelledAccruals = computed(() => {
    const folio = this.selectedFolio();
    return (folio?.accruals ?? []).filter(a => !a.active);
  });

  // Facilities & Form
  readonly facilities = signal<FacilityResponse[]>([]);
  readonly selectedFacilityId = signal<number | null>(null);
  readonly facilitySearch = signal('');
  quantity = 1;
  readonly serviceDate = signal(this.getLocalDate());
  readonly facilityPrice = signal<number | null>(null);

  readonly estimatedTotal = computed(() => {
    const price = this.facilityPrice();
    return price !== null ? price * this.quantity : 0;
  });

  // Payment Form Modal / Section
  readonly paymentModalOpen = signal(false);
  paymentMethod: PaymentMethod = PaymentMethod.BANK_TRANSFER;
  paymentAmount: number | null = null;
  paymentDescription = '';

  ngOnInit(): void {
    if (this.group) {
      this.loadData();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['group'] && this.group) {
      this.selectedFolioId.set(null);
      this.loadData();
    } else if (changes['requestedFolioId'] && this.requestedFolioId !== null) {
      this.selectedFolioId.set(this.requestedFolioId);
    }
  }

  loadData(): void {
    if (!this.group?.group?.id) return;
    this.loading.set(true);
    this.error.set('');

    const group = this.group;
    const reservationIds = [...new Set((group.reservations ?? []).map(item => item.reservation.id))];
    const reservationFolios$ = reservationIds.length
      ? forkJoin(reservationIds.map(id =>
        this.folioService.getByReservationId(id).pipe(catchError(() => of([] as FolioResponse[])))
      ))
      : of([] as FolioResponse[][]);
    const hotelId = group.group.hotelId;

    forkJoin({
      groupFolios: this.groupsApi.getGroupFolios(group.group.id),
      reservationFolios: reservationFolios$,
      facilities: hotelId
        ? this.facilityService.getActiveByHotelId(hotelId).pipe(catchError(() => of([])))
        : of([] as FacilityResponse[])
    }).subscribe({
      next: ({ groupFolios, reservationFolios, facilities }) => {
        const allFolios = [...groupFolios, ...reservationFolios.flat()]
          .filter((folio, index, list) => list.findIndex(item => item.id === folio.id) === index)
          .sort((a, b) => a.id - b.id);
        this.folios.set(allFolios);
        this.facilities.set(facilities);
        const requestedFolioId = this.requestedFolioId;
        if (requestedFolioId !== null && allFolios.some(folio => folio.id === requestedFolioId)) {
          this.selectedFolioId.set(requestedFolioId);
        } else if (!allFolios.some(folio => folio.id === this.selectedFolioId())) {
          this.selectedFolioId.set(allFolios[0]?.id ?? null);
        }
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message || 'Помилка завантаження рахунків групи');
        this.loading.set(false);
      }
    });
  }

  folioScope(folio: FolioResponse): string {
    if (folio.groupBookingId === this.group?.group?.id) return 'Рахунок групи';
    const reservation = this.group?.reservations.find(item => item.reservation.id === folio.reservationId)?.reservation;
    const roomNumber = reservation?.room?.roomNumber;
    return `Бронювання №${folio.reservationId}${roomNumber ? ` · номер ${roomNumber}` : ''}`;
  }

  selectFolio(folioId: number): void {
    this.selectedFolioId.set(folioId);
    this.error.set('');
    this.success.set('');
  }

  createAdditionalFolio(): void {
    if (!this.group?.group?.id) return;
    this.saving.set(true);
    this.error.set('');
    this.groupsApi.createGroupFolio(this.group.group.id).subscribe({
      next: (folio) => {
        this.success.set(`Додатковий рахунок №${folio.id} створено`);
        this.saving.set(false);
        this.loadData();
        this.selectedFolioId.set(folio.id);
      },
      error: (err) => {
        this.error.set(err?.error?.message || 'Не вдалося створити додатковий рахунок');
        this.saving.set(false);
      }
    });
  }

  // Facility autocomplete
  facilityOptionLabel(facility: FacilityResponse): string {
    return facility.unit ? `${facility.name} (${facility.unit})` : facility.name;
  }

  selectFacilityBySearch(value: string): void {
    this.facilitySearch.set(value);
    const found = this.facilities().find(f => this.facilityOptionLabel(f) === value || f.name.toLowerCase() === value.trim().toLowerCase());
    if (found) {
      this.selectedFacilityId.set(found.id);
      this.fetchPrice(found.id, this.serviceDate());
    } else {
      this.selectedFacilityId.set(null);
      this.facilityPrice.set(null);
    }
  }

  onServiceDateChange(newDate: string): void {
    this.serviceDate.set(newDate);
    const fid = this.selectedFacilityId();
    if (fid) {
      this.fetchPrice(fid, newDate);
    }
  }

  fetchPrice(facilityId: number, date: string): void {
    this.priceLoading.set(true);
    this.priceError.set('');
    this.facilityPriceService.getPriceForDate(facilityId, date).subscribe({
      next: (res) => {
        this.facilityPrice.set(res.price);
        this.priceLoading.set(false);
      },
      error: (err) => {
        this.facilityPrice.set(null);
        this.priceError.set(err?.error?.message || 'Не вдалося отримати ціну послуги на цю дату');
        this.priceLoading.set(false);
      }
    });
  }

  adjustQuantity(delta: number): void {
    const next = this.quantity + delta;
    if (next >= 1) {
      this.quantity = next;
    }
  }

  addAccrual(): void {
    const folio = this.selectedFolio();
    const facilityId = this.selectedFacilityId();
    if (!folio || !facilityId) return;

    this.saving.set(true);
    this.error.set('');
    this.success.set('');

    this.accrualService.create({
      facilityId,
      folioId: folio.id,
      serviceDate: this.serviceDate(),
      quantity: this.quantity
    }).subscribe({
      next: (accrual) => {
        this.success.set(`Послугу «${accrual.name}» успішно додано до рахунку №${folio.id}`);
        this.saving.set(false);
        this.facilitySearch.set('');
        this.selectedFacilityId.set(null);
        this.facilityPrice.set(null);
        this.quantity = 1;
        this.loadData();
      },
      error: (err) => {
        this.error.set(err?.error?.message || 'Помилка додавання нарахування');
        this.saving.set(false);
      }
    });
  }

  cancelAccrual(accrual: AccrualResponse): void {
    if (!confirm(`Анулювати нарахування «${accrual.name}» на суму ${accrual.amount} ₴?`)) return;
    this.saving.set(true);
    this.error.set('');
    this.success.set('');

    this.accrualService.delete(accrual.id).subscribe({
      next: () => {
        this.success.set(`Нарахування «${accrual.name}» анульовано`);
        this.saving.set(false);
        this.loadData();
      },
      error: (err) => {
        this.error.set(err?.error?.message || 'Помилка анулювання нарахування');
        this.saving.set(false);
      }
    });
  }

  // Payments
  openPaymentModal(): void {
    const folio = this.selectedFolio();
    if (!folio) return;
    this.paymentAmount = Number(folio.balance) > 0 ? Number(folio.balance) : null;
    this.paymentDescription = `Оплата за групу ${this.group?.group?.groupName || ''} (Рахунок №${folio.id})`;
    this.paymentModalOpen.set(true);
  }

  closePaymentModal(): void {
    this.paymentModalOpen.set(false);
  }

  submitPayment(): void {
    const folio = this.selectedFolio();
    if (!folio || !this.paymentAmount || this.paymentAmount <= 0) return;

    this.saving.set(true);
    this.error.set('');
    this.success.set('');

    this.paymentService.create({
      folioId: folio.id,
      amount: this.paymentAmount,
      method: this.paymentMethod,
      description: this.paymentDescription
    }).subscribe({
      next: () => {
        this.success.set(`Платіж на суму ${this.paymentAmount} ₴ успішно зареєстровано`);
        this.saving.set(false);
        this.paymentModalOpen.set(false);
        this.loadData();
      },
      error: (err) => {
        this.error.set(err?.error?.message || 'Помилка проведення платежу');
        this.saving.set(false);
      }
    });
  }

  closeFolio(): void {
    const folio = this.selectedFolio();
    if (!folio) return;
    if (Number(folio.balance) !== 0) {
      this.error.set('Неможливо закрити рахунок із ненульовим залишком');
      return;
    }
    if (!confirm(`Закрити рахунок №${folio.id}?`)) return;

    this.saving.set(true);
    this.error.set('');
    this.success.set('');

    this.folioService.close(folio.id).subscribe({
      next: () => {
        this.success.set(`Рахунок №${folio.id} закрито`);
        this.saving.set(false);
        this.loadData();
      },
      error: (err) => {
        this.error.set(err?.error?.message || 'Не вдалося закрити рахунок');
        this.saving.set(false);
      }
    });
  }

  paymentMethodLabel(method: PaymentMethod): string {
    switch (method) {
      case PaymentMethod.CASH: return 'Готівка';
      case PaymentMethod.CARD: return 'Банківська картка';
      case PaymentMethod.BANK_TRANSFER: return 'Безготівковий розрахунок';
      case PaymentMethod.BALANCE: return 'З балансу';
      default: return method;
    }
  }

  private getLocalDate(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}

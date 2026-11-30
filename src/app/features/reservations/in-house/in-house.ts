import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, effect, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ReservationService } from '../../../core/services/reservation.service';

import { ReservationStatus } from '../../../core/models/enums/reservation-status.enum';
import {ReservationResponse} from '../../../core/models/reservation/reservation-response.model';
import { FolioService } from '../../../core/services/folio.service';
import { AccrualService } from '../../../core/services/accrual.service';
import { FolioResponse } from '../../../core/models/billing/folio-response.model';
import { AccrualResponse } from '../../../core/models/billing/accrual-response.model';
import { FolioStatus } from '../../../core/models/enums/folio-status.enum';
import { HotelContextService } from '../../../core/services/hotel-context.service';
import { apiErrorMessage } from '../../../core/utils/api-error-message';

@Component({
  selector: 'app-in-house',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    RouterLink
  ],
  templateUrl: './in-house.html',
  styleUrl: './in-house.scss'
})
export class InHouseComponent implements OnInit {
  private readonly reservationService = inject(ReservationService);
  private readonly hotelContext = inject(HotelContextService);
  private readonly folioService = inject(FolioService);
  private readonly accrualService = inject(AccrualService);
  private readonly router = inject(Router);

  readonly guests = signal<ReservationResponse[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly amountError = signal(false);
  readonly totalsByReservationId = signal<Record<number, number>>({});
  readonly contextReady = this.hotelContext.ready;
  readonly selectedHotelId = this.hotelContext.selectedHotelId;
  private lastLoadedHotelId: number | null | undefined;
  private requestVersion = 0;

  constructor() {
    effect(() => {
      if (!this.hotelContext.ready()) return;
      const hotelId = this.hotelContext.selectedHotelId();
      if (hotelId === this.lastLoadedHotelId) return;
      this.lastLoadedHotelId = hotelId;
      this.requestVersion++;
      this.loading.set(false);
      this.error.set(null);
      this.guests.set([]);
      this.totalsByReservationId.set({});
      this.amountError.set(false);
      if (hotelId !== null) this.loadGuests();
    });
  }

  ngOnInit(): void {
    this.hotelContext.loadHotels().subscribe({ error: error => this.error.set(apiErrorMessage(error, 'Не вдалося завантажити доступні готелі.')) });
  }

  loadGuests(): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (hotelId === null) {
      this.requestVersion++;
      this.loading.set(false);
      this.error.set(null);
      this.guests.set([]);
      this.totalsByReservationId.set({});
      this.amountError.set(false);
      return;
    }
    const requestVersion = ++this.requestVersion;
    this.loading.set(true);
    this.error.set(null);
    this.amountError.set(false);

    forkJoin({
      reservations: this.reservationService.getByStatus(ReservationStatus.IN_HOUSE),
      folios: this.folioService.getByHotelId(hotelId).pipe(catchError(() => {
        if (requestVersion === this.requestVersion) this.amountError.set(true);
        return of([] as FolioResponse[]);
      })),
      accruals: this.accrualService.getUnassignedByHotelId(hotelId).pipe(catchError(() => {
        if (requestVersion === this.requestVersion) this.amountError.set(true);
        return of([] as AccrualResponse[]);
      }))
    })
      .pipe(finalize(() => {
        if (requestVersion === this.requestVersion) this.loading.set(false);
      }))
      .subscribe({
        next: data => {
          if (requestVersion !== this.requestVersion || this.hotelContext.selectedHotelId() !== hotelId) return;
          this.guests.set(data.reservations.filter(reservation => reservation.room?.hotelId === hotelId));
          this.totalsByReservationId.set(this.calculateTotals(data.folios, data.accruals));
        },
        error: error => {
          if (requestVersion !== this.requestVersion || this.hotelContext.selectedHotelId() !== hotelId) return;
          this.guests.set([]);
          this.totalsByReservationId.set({});
          this.error.set(apiErrorMessage(error, 'Не вдалося завантажити список гостей.'));
        }
      });
  }

  getGuestName(reservation: ReservationResponse): string {
    const guest = reservation.primaryGuest;

    return [
      guest?.lastName,
      guest?.firstName,
      guest?.middleName
    ]
      .filter(Boolean)
      .join(' ') || reservation.guestName || '—';
  }

  getCommentText(reservation: ReservationResponse): string {
    return reservation.comments?.map(comment => comment.text).join(', ') || '—';
  }

  getReservationTotal(reservationId: number): number {
    return this.totalsByReservationId()[reservationId] ?? 0;
  }

  private calculateTotals(folios: FolioResponse[], accruals: AccrualResponse[]): Record<number, number> {
    const totals: Record<number, number> = {};
    for (const folio of folios) {
      if (folio.status !== FolioStatus.OPEN || folio.reservationId === null) continue;
      totals[folio.reservationId] = Math.round(((totals[folio.reservationId] ?? 0) + Number(folio.balance ?? 0)) * 100) / 100;
    }
    for (const accrual of accruals) {
      if (!accrual.active || accrual.folioId !== null || accrual.reservationId === null) continue;
      totals[accrual.reservationId] = Math.round(((totals[accrual.reservationId] ?? 0) + Number(accrual.amount ?? 0)) * 100) / 100;
    }
    return totals;
  }

  openReservation(id: number): void {
    this.router.navigate(['/reservations', id]);
  }
}

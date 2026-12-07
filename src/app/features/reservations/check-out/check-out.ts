import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { ReservationService } from '../../../core/services/reservation.service';
import { RoomService } from '../../../core/services/room.service';
import { RoomResponse } from '../../../core/models/hotel/room-response.model';
import { ReservationCheckOutResponse } from '../../../core/models/reservation/reservation-check-out-response.model';
import { ReservationStatus } from '../../../core/models/enums/reservation-status.enum';
import { FolioService } from '../../../core/services/folio.service';
import { AccrualService } from '../../../core/services/accrual.service';
import { FolioResponse } from '../../../core/models/billing/folio-response.model';
import { AccrualResponse } from '../../../core/models/billing/accrual-response.model';
import { FolioStatus } from '../../../core/models/enums/folio-status.enum';
import { HotelContextService } from '../../../core/services/hotel-context.service';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { DatePicker } from '../../../shared/date-picker/date-picker';

@Component({
  selector: 'app-check-out',
  standalone: true,
  imports: [DatePipe, DecimalPipe, DatePicker],
  templateUrl: './check-out.html',
  styleUrl: './check-out.scss'
})
export class CheckOut implements OnInit {
  private readonly reservationService = inject(ReservationService);
  private readonly router = inject(Router);
  private readonly roomService = inject(RoomService);
  private readonly folioService = inject(FolioService);
  private readonly accrualService = inject(AccrualService);
  private readonly hotelContext = inject(HotelContextService);

  readonly reservations = signal<ReservationCheckOutResponse[]>([]);
  readonly selectedDate = signal(this.formatDate(new Date()));
  readonly loading = signal(false);
  readonly error = signal('');
  readonly rooms = signal<RoomResponse[]>([]);
  readonly checkingOutId = signal<number | null>(null);
  readonly totalsByReservationId = signal<Record<number, number>>({});
  readonly amountError = signal(false);
  readonly showDeparted = signal(false);
  readonly showPending = signal(true);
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
      this.error.set('');
      this.reservations.set([]);
      this.rooms.set([]);
      this.totalsByReservationId.set({});
      this.amountError.set(false);
      if (hotelId !== null) this.loadCheckOuts();
    });
  }

  readonly pendingCheckOuts = computed(() =>
    this.reservations().filter(
      reservation => reservation.status === ReservationStatus.IN_HOUSE
    ).length
  );

  readonly departedCheckOuts = computed(() =>
    this.reservations().filter(reservation => reservation.status === ReservationStatus.COMPLETED).length
  );

  readonly visibleReservations = computed(() => this.reservations()
    .filter(reservation =>
      (this.showDeparted() && reservation.status === ReservationStatus.COMPLETED) ||
      (this.showPending() && reservation.status === ReservationStatus.IN_HOUSE)
    )
    .slice()
    .sort((a, b) => new Date(a.checkOut).getTime() - new Date(b.checkOut).getTime())
  );

  toggleDeparted(): void {
    this.showDeparted.update(value => !value);
  }

  togglePending(): void {
    this.showPending.update(value => !value);
  }

  ngOnInit(): void {
    this.hotelContext.loadHotels().subscribe({ error: error => this.error.set(error?.error?.message ?? 'Не вдалося завантажити доступні готелі.') });
  }

  onDateSelected(value: string): void {
    if (!value) {
      return;
    }

    this.selectedDate.set(value);
    this.loadCheckOuts();
  }

  openReservation(id: number): void {
    this.router.navigate(['/reservations', id]);
  }

  private loadCheckOuts(): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (hotelId === null) { this.requestVersion++; this.reservations.set([]); this.rooms.set([]); this.totalsByReservationId.set({}); this.amountError.set(false); this.loading.set(false); return; }
    const requestVersion = ++this.requestVersion;
    this.loading.set(true);
    this.error.set('');
    this.amountError.set(false);

    forkJoin({
      reservations: this.reservationService.getByCheckOutDate(
        this.selectedDate()
      ),
      rooms: this.roomService.getAllByHotelId(hotelId).pipe(
        catchError(() => of([] as RoomResponse[]))
      ),
      folios: this.folioService.getByHotelId(hotelId).pipe(catchError(() => {
        if (requestVersion === this.requestVersion) this.amountError.set(true);
        return of([] as FolioResponse[]);
      })),
      accruals: this.accrualService.getAll().pipe(catchError(() => {
        if (requestVersion === this.requestVersion) this.amountError.set(true);
        return of([] as AccrualResponse[]);
      }))
    })
      .pipe(
        finalize(() => {
          if (requestVersion === this.requestVersion) this.loading.set(false);
        })
      )
      .subscribe({
        next: data => {
          if (requestVersion !== this.requestVersion || this.hotelContext.selectedHotelId() !== hotelId) return;
          const allowedRoomIds = new Set(data.rooms.filter(room => room.hotelId === hotelId).map(room => room.id));
          this.reservations.set(data.reservations.filter(item => allowedRoomIds.has(item.roomId)));
          this.rooms.set(data.rooms);
          this.totalsByReservationId.set(this.calculateTotals(data.folios, data.accruals.filter(accrual => accrual.hotelId === hotelId)));
        },
        error: error => {
          if (requestVersion !== this.requestVersion || this.hotelContext.selectedHotelId() !== hotelId) return;
          this.reservations.set([]);
          this.totalsByReservationId.set({});

          this.error.set(apiErrorMessage(error, 'Не вдалося завантажити список виїздів.'));
        }
      });
  }

  checkOut(reservation: ReservationCheckOutResponse): void {
    if (
      this.checkingOutId() !== null ||
      reservation.status !== ReservationStatus.IN_HOUSE ||
      this.amountError() ||
      this.getReservationTotal(reservation.id) !== 0
    ) {
      return;
    }

    this.checkingOutId.set(reservation.id);
    this.error.set('');

    this.reservationService
      .checkOut(reservation.id)
      .pipe(
        finalize(() => this.checkingOutId.set(null))
      )
      .subscribe({
        next: () => this.loadCheckOuts(),
        error: error => {
          this.error.set(
            error?.error?.message ||
            error?.message ||
            `Не вдалося зареєструвати виїзд. Код відповіді: ${error?.status || 'невідомий'}`
          );
        }
      });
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

  formatTime(value: string): string {
    return new Date(value).toLocaleTimeString('uk-UA', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getCommentText(reservation: ReservationCheckOutResponse): string {
    return reservation.comments?.map(comment => comment.text).join(', ') || '—';
  }

  getRoomNumber(roomId: number): string {
    return this.rooms().find(room => room.id === roomId)?.roomNumber ?? `#${roomId}`;
  }

  getRoomStatusClass(roomId: number): string {
    const room = this.rooms().find(item => item.id === roomId);
    if (!room) return 'occupied';
    if (room.status === 'OCCUPIED') return 'occupied';
    if (room.status === 'CLEANING') return 'cleaning';
    if (room.status === 'DIRTY' || !room.clean) return 'dirty';
    return 'available';
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }
}

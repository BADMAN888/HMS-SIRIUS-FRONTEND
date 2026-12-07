import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { ReservationService } from '../../../core/services/reservation.service';
import { RoomService } from '../../../core/services/room.service';
import { RoomResponse } from '../../../core/models/hotel/room-response.model';
import { ReservationCheckInResponse } from '../../../core/models/reservation/reservation-check-in-response.model';
import { ReservationStatus } from '../../../core/models/enums/reservation-status.enum';
import { HotelContextService } from '../../../core/services/hotel-context.service';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { DatePicker } from '../../../shared/date-picker/date-picker';

@Component({
  selector: 'app-check-in',
  standalone: true,
  imports: [DatePipe, DecimalPipe, DatePicker],
  templateUrl: './check-in.html',
  styleUrl: './check-in.scss'
})
export class CheckIn implements OnInit {
  private readonly reservationService = inject(ReservationService);
  private readonly router = inject(Router);
  private readonly roomService = inject(RoomService);
  private readonly hotelContext = inject(HotelContextService);

  readonly reservations = signal<ReservationCheckInResponse[]>([]);
  readonly selectedDate = signal(this.formatDate(new Date()));
  readonly loading = signal(false);
  readonly error = signal('');
  readonly rooms = signal<RoomResponse[]>([]);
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
      if (hotelId !== null) this.loadCheckIns();
    });
  }

  readonly pendingCheckIns = computed(() =>
    this.reservations().filter(
      reservation =>
        reservation.status === ReservationStatus.RESERVED
    ).length
  );

  ngOnInit(): void {
    this.hotelContext.loadHotels().subscribe({ error: error => this.error.set(error?.error?.message ?? 'Не вдалося завантажити доступні готелі.') });
  }

  onDateSelected(value: string): void {
    if (!value) {
      return;
    }

    this.selectedDate.set(value);
    this.loadCheckIns();
  }

  openReservation(id: number): void {
    this.router.navigate(['/reservations', id]);
  }

  private loadCheckIns(): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (hotelId === null) { this.requestVersion++; this.reservations.set([]); this.rooms.set([]); this.loading.set(false); return; }
    const requestVersion = ++this.requestVersion;
    this.loading.set(true);
    this.error.set('');

    forkJoin({
      reservations: this.reservationService.getByCheckInDate(
        this.selectedDate()
      ),
      rooms: this.roomService.getAllByHotelId(hotelId).pipe(
        catchError(() => of([] as RoomResponse[]))
      )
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
          this.reservations.set(data.reservations.filter(item => item.status === ReservationStatus.RESERVED && allowedRoomIds.has(item.roomId)));
          this.rooms.set(data.rooms);
        },
        error: error => {
          if (requestVersion !== this.requestVersion || this.hotelContext.selectedHotelId() !== hotelId) return;
          this.reservations.set([]);

          this.error.set(apiErrorMessage(error, 'Не вдалося завантажити список заїздів.'));
        }
      });
  }

  formatTime(value: string): string {
    return new Date(value).toLocaleTimeString('uk-UA', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getCommentText(reservation: ReservationCheckInResponse): string {
    return reservation.comments?.map(comment => comment.text).join(', ') || '—';
  }

  getRoomNumber(roomId: number): string {
    return this.rooms().find(room => room.id === roomId)?.roomNumber ?? `#${roomId}`;
  }

  getRoomStatus(roomId: number): string {
    return this.rooms().find(room => room.id === roomId)?.status ?? '';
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
  newReservation(): void {
    this.router.navigate(['/reservations', 'new']);
  }
}

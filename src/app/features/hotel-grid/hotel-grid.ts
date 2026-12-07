import { DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, computed, effect, HostListener, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, of } from 'rxjs';
import { HotelGridService } from '../../core/services/hotel-grid.service';
import { HotelGridReservationResponse } from '../../core/models/hotel-grid/hotel-grid-reservation-response.model';
import {HotelGridRoomResponse} from '../../core/models/hotel-grid/hotel-grid-room-response.model';
import { HotelGridRepairResponse } from '../../core/models/hotel-grid/hotel-grid-repair-response.model';
import { ReservationService } from '../../core/services/reservation.service';
import { ReservationRequest } from '../../core/models/reservation/reservation-request.model';
import { ReservationResponse } from '../../core/models/reservation/reservation-response.model';
import { RoomStatus } from '../../core/models/enums/room-status.enum';
import { RoomService } from '../../core/services/room.service';
import { HotelContextService } from '../../core/services/hotel-context.service';
import { BookingCalculator, BookingCalculatorHotel } from './booking-calculator/booking-calculator';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { GridDatePicker } from './grid-date-picker';
import { NewBookingLink } from './new-booking-link';


@Component({
  selector: 'app-hotel-grid',
  standalone: true,
  imports: [DatePipe, BookingCalculator, GridDatePicker, NewBookingLink],
  templateUrl: './hotel-grid.html',
  styleUrl: './hotel-grid.scss'
})
export class HotelGrid implements OnInit {
  private readonly hotelGridService = inject(HotelGridService);
  private readonly reservationService = inject(ReservationService);
  private readonly roomService = inject(RoomService);
  private readonly hotelContext = inject(HotelContextService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly dayWidth = 92;
  readonly roomColumnWidth = 140;
  readonly shiftDays = 10;

  readonly days = signal<Date[]>([]);
  readonly rooms = signal<HotelGridRoomResponse[]>([]);

  startDateValue = '';
  endDateValue = '';

  loading = false;
  error = '';
  readonly roomStatus = RoomStatus;
  readonly roomStatusOptions = [
    { status: RoomStatus.AVAILABLE, label: 'Р”РѕСЃС‚СѓРїРЅРёР№' },
    { status: RoomStatus.OCCUPIED, label: 'Р—Р°Р№РЅСЏС‚РёР№' },
    { status: RoomStatus.CLEANING, label: 'РџСЂРёР±РёСЂР°РЅРЅСЏ' },
    { status: RoomStatus.DIRTY, label: 'Р‘СЂСѓРґРЅРёР№' }
  ];
  readonly updatingRoomStatus = new Set<number>();
  roomStatusMenuRoomId: number | null = null;
  calculatorOpen = false;

  private gridStart!: Date;
  private gridEnd!: Date;
  private cellSelection: { roomId: number; startIndex: number; endIndex: number } | null = null;
  reservationMove: { reservation: HotelGridReservationResponse; fromRoomId: number; startX: number; startY: number; moved: boolean } | null = null;
  private suppressReservationClick = false;
  movingReservationId: number | null = null;
  moveTargetRoomId: number | null = null;
  private reservationHoldTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingReservationMove: { reservation: HotelGridReservationResponse; fromRoomId: number; startX: number; startY: number; pointerId: number; target: HTMLElement | null } | null = null;
  reservationMoveArmed = false;
  private lastLoadedHotelId: number | null | undefined;
  private gridRequestVersion = 0;

  constructor() {
    effect(() => {
      if (!this.hotelContext.ready()) return;
      const hotelId = this.hotelContext.selectedHotelId();
      if (hotelId === this.lastLoadedHotelId) return;
      this.lastLoadedHotelId = hotelId;
      this.gridRequestVersion++;
      this.rooms.set([]);
      this.error = '';
      if (hotelId !== null) this.loadGrid();
      else this.cdr.detectChanges();
    });
  }

  readonly numberOfDays = computed(() => this.days().length);

  readonly roomGroups = computed(() => {
    const groups = new Map<number, { categoryId: number; categoryName: string; rooms: HotelGridRoomResponse[] }>();
    for (const room of this.rooms()) {
      let group = groups.get(room.categoryId);
      if (!group) {
        group = { categoryId: room.categoryId, categoryName: room.categoryName, rooms: [] };
        groups.set(room.categoryId, group);
      }
      group.rooms.push(room);
    }
    return [...groups.values()]
      .map(group => ({
        ...group,
        rooms: group.rooms.sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, 'uk', { numeric: true }))
      }))
      .sort((a, b) => a.categoryName.localeCompare(b.categoryName, 'uk'));
  });

  readonly calculatorHotels = computed((): BookingCalculatorHotel[] => {
    const hotels = new Map<number, string>();
    for (const room of this.rooms()) hotels.set(room.hotelId, room.hotelName);
    return [...hotels].map(([id, name]) => ({ id, name }));
  });

  ngOnInit(): void {
    const today = this.startOfDay(new Date());

    this.gridStart = today;
    this.gridEnd = this.addDays(today, 30);

    this.syncDateInputs();
    this.updateDays();
    this.hotelContext.loadHotels().subscribe({ error: error => { this.error = error?.error?.message ?? 'РќРµ РІРґР°Р»РѕСЃСЏ Р·Р°РІР°РЅС‚Р°Р¶РёС‚Рё РґРѕСЃС‚СѓРїРЅС– РіРѕС‚РµР»С–.'; this.cdr.detectChanges(); } });
  }

  movePeriod(offset: number): void {
    this.gridStart = this.addDays(this.gridStart, offset);
    this.gridEnd = this.addDays(this.gridEnd, offset);

    this.syncDateInputs();
    this.updateDays();
    this.loadGrid();
  }

  goToToday(): void {
    this.gridStart = this.startOfDay(new Date());
    this.gridEnd = this.addDays(this.gridStart, 30);

    this.syncDateInputs();
    this.updateDays();
    this.loadGrid();
  }

  applyDateRange(): void {
    if (!this.startDateValue) {
      this.error = 'Р’РёР±РµСЂРё РїРѕС‡Р°С‚РєРѕРІСѓ РґР°С‚Сѓ.';
      return;
    }

    const start = this.parseInputDate(this.startDateValue);

    if (Number.isNaN(start.getTime())) {
      this.error = 'Р’РєР°Р¶Рё РєРѕСЂРµРєС‚РЅСѓ РґР°С‚Сѓ.';
      return;
    }

    this.gridStart = start;
    this.gridEnd = this.addDays(start, 30);

    this.updateDays();
    this.loadGrid();
  }

  selectStartDate(iso: string): void {
    this.startDateValue = iso;
    this.applyDateRange();
  }

  private syncDateInputs(): void {
    this.startDateValue = this.formatDate(this.gridStart);
    this.endDateValue = this.formatDate(this.gridEnd);
  }

  private updateDays(): void {
    const count = this.getDaysBetween(this.gridStart, this.gridEnd);

    this.days.set(Array.from(
      { length: count },
      (_, index) => this.addDays(this.gridStart, index)
    ));
  }

  private loadGrid(): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (hotelId === null) { this.rooms.set([]); this.loading = false; return; }
    const requestVersion = ++this.gridRequestVersion;
    this.loading = true;
    this.error = '';
    this.cdr.detectChanges();

    const startDate = this.formatDate(this.gridStart);
    const endDate = this.formatDate(this.gridEnd);

    this.hotelGridService
      .getGrid(startDate, endDate)
      .pipe(
        catchError(error => {
          if (requestVersion === this.gridRequestVersion && this.hotelContext.selectedHotelId() === hotelId) {
            this.rooms.set([]);
            this.error = apiErrorMessage(error, 'РќРµ РІРґР°Р»РѕСЃСЏ Р·Р°РІР°РЅС‚Р°Р¶РёС‚Рё С€Р°С…РјР°С‚РєСѓ.');
          }

          return of(null);
        }),
        finalize(() => {
          if (requestVersion === this.gridRequestVersion) this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe(response => {
        if (response && requestVersion === this.gridRequestVersion && this.hotelContext.selectedHotelId() === hotelId) {
          this.rooms.set((response.rooms ?? [])
            .filter(room => room.hotelId === hotelId)
            .map(room => ({
              ...room,
              reservations: (room.reservations ?? []).filter(reservation =>
                reservation.status !== 'CANCELLED' && reservation.status !== 'NO_SHOW'
              ),
              repairs: room.repairs ?? []
            })));
        }

        this.cdr.detectChanges();
      });
  }

  getReservationsForRoom(
    room: HotelGridRoomResponse
  ): HotelGridReservationResponse[] {
    return room.reservations ?? [];
  }

  getRepairsForRoom(room: HotelGridRoomResponse): HotelGridRepairResponse[] {
    return room.repairs ?? [];
  }

  getRepairLeft(repair: HotelGridRepairResponse): number {
    const start = this.parseDateTime(repair.startAt);
    const visibleStart = start < this.gridStart ? this.gridStart : start;
    return this.roomColumnWidth + this.getTimelineOffset(visibleStart) * this.dayWidth;
  }

  getRepairWidth(repair: HotelGridRepairResponse): number {
    const start = this.parseDateTime(repair.startAt);
    const end = this.parseDateTime(repair.endAt);
    const visibleStart = start < this.gridStart ? this.gridStart : start;
    const visibleEnd = end > this.gridEnd ? this.gridEnd : end;
    const visibleDuration = this.getTimelineOffset(visibleEnd) - this.getTimelineOffset(visibleStart);
    return Math.max(18, visibleDuration * this.dayWidth - 6);
  }

  getRepairLabel(repair: HotelGridRepairResponse): string {
    return repair.status === 'OUT_OF_ORDER' ? 'Р РµРјРѕРЅС‚ (OOO)' : 'Р РµРјРѕРЅС‚ (OOS)';
  }

  formatRepairRange(repair: HotelGridRepairResponse): string {
    return `${this.formatReservationDate(repair.startAt)} - ${this.formatReservationDate(repair.endAt)}`;
  }

  openRoomStatusMenu(event: MouseEvent, room: HotelGridRoomResponse): void {
    event.preventDefault();
    event.stopPropagation();
    this.roomStatusMenuRoomId = room.id;
  }

  toggleRoomStatusMenu(event: MouseEvent, room: HotelGridRoomResponse): void {
    event.stopPropagation();
    this.roomStatusMenuRoomId = this.roomStatusMenuRoomId === room.id ? null : room.id;
  }

  setRoomStatus(room: HotelGridRoomResponse, status: RoomStatus): void {
    if (this.updatingRoomStatus.has(room.id)) return;
    this.updatingRoomStatus.add(room.id);
    this.roomService.updateRoomStatus(room.id, { status }).subscribe({
      next: updatedRoom => {
        this.rooms.update(rooms => rooms.map(item => item.id === room.id
          ? { ...item, status: updatedRoom.status, clean: updatedRoom.clean }
          : item));
        this.roomStatusMenuRoomId = null;
        this.updatingRoomStatus.delete(room.id);
        this.cdr.detectChanges();
      },
      error: error => {
        this.error = apiErrorMessage(error, 'РќРµ РІРґР°Р»РѕСЃСЏ Р·РјС–РЅРёС‚Рё СЃС‚Р°С‚СѓСЃ РЅРѕРјРµСЂР°.');
        this.updatingRoomStatus.delete(room.id);
        this.cdr.detectChanges();
      }
    });
  }

  @HostListener('document:click')
  closeRoomStatusMenu(): void {
    this.roomStatusMenuRoomId = null;
  }

  startCellSelection(event: PointerEvent, room: HotelGridRoomResponse, dayIndex: number): void {
    if (event.button !== 0) return;
    this.cellSelection = { roomId: room.id, startIndex: dayIndex, endIndex: dayIndex };
  }

  isCellSelected(roomId: number, dayIndex: number): boolean {
    const selection = this.cellSelection;
    if (!selection || selection.roomId !== roomId) return false;
    const low = Math.min(selection.startIndex, selection.endIndex);
    const high = Math.max(selection.startIndex, selection.endIndex);
    return dayIndex >= low && dayIndex <= high;
  }

  startReservationMove(event: PointerEvent, reservation: HotelGridReservationResponse, room: HotelGridRoomResponse): void {
    if (reservation.roomLocked) return;
    if (reservation.status === 'CANCELLED' || reservation.status === 'NO_SHOW' || reservation.status === 'COMPLETED') return;
    if (this.updatingRoomStatus.has(room.id) || this.movingReservationId !== null) return;
    if (event.button !== 0) return;
    event.stopPropagation();
    this.clearReservationHold();
    this.pendingReservationMove = {
      reservation,
      fromRoomId: room.id,
      startX: event.clientX,
      startY: event.clientY,
      pointerId: event.pointerId,
      target: event.currentTarget as HTMLElement | null
    };
    this.reservationHoldTimer = setTimeout(() => {
      const pending = this.pendingReservationMove;
      if (!pending) return;
      this.pendingReservationMove = null;
      this.reservationHoldTimer = null;
      this.reservationMoveArmed = true;
      this.moveTargetRoomId = pending.fromRoomId;
      this.reservationMove = {
        reservation: pending.reservation,
        fromRoomId: pending.fromRoomId,
        startX: pending.startX,
        startY: pending.startY,
        moved: false
      };
      try { pending.target?.setPointerCapture?.(pending.pointerId); } catch {}
      this.suppressReservationClick = true;
      this.cdr.detectChanges();
    }, 1000);
  }

  openReservation(reservation: HotelGridReservationResponse): void {
    if (this.suppressReservationClick || this.reservationMoveArmed || this.reservationMove || this.pendingReservationMove) {
      this.suppressReservationClick = false;
      return;
    }
    void this.router.navigate(['/reservations', reservation.id]);
  }

  private clearReservationHold(): void {
    if (this.reservationHoldTimer) {
      clearTimeout(this.reservationHoldTimer);
      this.reservationHoldTimer = null;
    }
    this.pendingReservationMove = null;
  }

  @HostListener('document:pointermove', ['$event'])
  onDocumentPointerMove(event: PointerEvent): void {
    if (this.cellSelection) {
      const target = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
      const row = target?.closest<HTMLElement>('.room-row');
      const cell = target?.closest<HTMLElement>('.room-day');
      const index = Number(cell?.dataset['dayIndex']);
      const roomId = Number(row?.dataset['roomId']);
      if (cell && roomId === this.cellSelection.roomId && Number.isInteger(index) && index !== this.cellSelection.endIndex) {
        this.cellSelection.endIndex = index;
        this.cdr.detectChanges();
      }
    }

    if (this.pendingReservationMove && !this.reservationMoveArmed) {
      const distance = Math.hypot(event.clientX - this.pendingReservationMove.startX, event.clientY - this.pendingReservationMove.startY);
      if (distance > 8) {
        this.clearReservationHold(); // movement before hold completes => treat as normal gesture, allow click
      }
      return;
    }

    if (this.reservationMove && this.reservationMoveArmed) {
      event.preventDefault();
      const distance = Math.hypot(event.clientX - this.reservationMove.startX, event.clientY - this.reservationMove.startY);
      const becameMoving = !this.reservationMove.moved && distance > 6;
      if (becameMoving) this.reservationMove.moved = true;
      const elements = typeof document.elementsFromPoint === 'function'
        ? document.elementsFromPoint(event.clientX, event.clientY)
        : [document.elementFromPoint(event.clientX, event.clientY) as Element];
      const row = elements
        .map(el => (el as HTMLElement | null)?.closest?.('.room-row'))
        .find((el): el is HTMLElement => !!el) as HTMLElement | undefined;
      const roomId = Number(row?.dataset['roomId']);
      const nextTarget = Number.isInteger(roomId) && roomId > 0 && roomId !== this.reservationMove.fromRoomId ? roomId : null;
      if (nextTarget !== this.moveTargetRoomId || becameMoving) {
        this.moveTargetRoomId = nextTarget;
        this.cdr.detectChanges();
      }
    }
  }

  @HostListener('document:pointercancel')
  onDocumentPointerCancel(): void {
    this.clearReservationHold();
    if (this.reservationMove || this.reservationMoveArmed) {
      this.reservationMove = null;
      this.moveTargetRoomId = null;
      this.reservationMoveArmed = false;
      this.suppressReservationClick = false;
      this.cdr.detectChanges();
    }
  }

  @HostListener('document:pointerup', ['$event'])
  onDocumentPointerUp(event: PointerEvent): void {
    if (this.cellSelection) {
      const selection = this.cellSelection;
      this.cellSelection = null;
      const first = Math.min(selection.startIndex, selection.endIndex);
      let last = Math.max(selection.startIndex, selection.endIndex);
      if (first === last) last += 1;
      const days = this.days();
      const checkInDate = days[first];
      const checkOutDate = days[last] ?? (days.length ? this.addDays(days[days.length - 1], 1) : undefined);
      if (checkInDate && checkOutDate) {
        void this.router.navigate(['/reservations/new'], {
          queryParams: {
            roomId: selection.roomId,
            checkIn: `${this.formatDate(checkInDate)}T14:00`,
            checkOut: `${this.formatDate(checkOutDate)}T12:00`
          }
        });
      }
    }

    if (this.pendingReservationMove && !this.reservationMoveArmed) {
      this.clearReservationHold(); // quick click -> click handler will open reservation
    }

    if (this.reservationMove || this.reservationMoveArmed) {
      const move = this.reservationMove;
      this.clearReservationHold();
      this.reservationMove = null;
      this.moveTargetRoomId = null;
      this.reservationMoveArmed = false;
      if (move?.moved) {
        this.suppressReservationClick = true;
        const elements = typeof document.elementsFromPoint === 'function'
          ? document.elementsFromPoint(event.clientX, event.clientY)
          : [document.elementFromPoint(event.clientX, event.clientY) as Element];
        const row = elements
          .map(el => (el as HTMLElement | null)?.closest?.('.room-row'))
          .find((el): el is HTMLElement => !!el) as HTMLElement | undefined;
        const roomId = Number(row?.dataset['roomId']);
        if (roomId && roomId !== move.fromRoomId) {
          this.moveReservation(move.reservation, roomId);
        }
        window.setTimeout(() => this.suppressReservationClick = false, 0);
      } else {
        // held for 1s but not dragged to another room: exit move mode without navigation
        this.suppressReservationClick = true;
        window.setTimeout(() => this.suppressReservationClick = false, 0);
      }
      this.cdr.detectChanges();
    }
  }

  private moveReservation(reservation: HotelGridReservationResponse, roomId: number): void {
    this.movingReservationId = reservation.id;
    this.reservationService.getById(reservation.id).subscribe({
      next: details => {
        const request: ReservationRequest = this.toReservationRequest(details, roomId);
        this.reservationService.update(details.id, request).subscribe({
          next: () => {
            this.movingReservationId = null;
            this.loadGrid();
          },
          error: error => {
            this.movingReservationId = null;
            this.error = apiErrorMessage(error, 'РќРµ РІРґР°Р»РѕСЃСЏ РїРµСЂРµРјС–СЃС‚РёС‚Рё Р±СЂРѕРЅСЋРІР°РЅРЅСЏ.');
            this.cdr.detectChanges();
          }
        });
      },
      error: error => {
        this.movingReservationId = null;
        this.error = apiErrorMessage(error, 'РќРµ РІРґР°Р»РѕСЃСЏ Р·Р°РІР°РЅС‚Р°Р¶РёС‚Рё Р±СЂРѕРЅСЋРІР°РЅРЅСЏ.');
        this.cdr.detectChanges();
      }
    });
  }

  private toReservationRequest(details: ReservationResponse, roomId: number): ReservationRequest {
    return {
      roomId,
      rateId: details.rate.id,
      paymentCategoryId: details.paymentCategoryId,
      primaryGuestId: details.primaryGuest?.id ?? null,
      guestName: details.guestName ?? '',
      guestPhone: details.guestPhone ?? '',
      guestEmail: details.guestEmail ?? '',
      roomLocked: details.roomLocked,
      guestIds: Array.from(new Set([
        ...(details.guestIds ?? []),
        ...(details.primaryGuest ? [details.primaryGuest.id] : [])
      ])),
      checkIn: details.checkIn,
      checkOut: details.checkOut,
      adults: details.adults,
      children: details.children,
      taxStatus: details.taxStatus,
      externalBookingNumber: details.externalBookingNumber,
      bookingSource: details.bookingSource,
      sourceCompanyId: details.sourceCompany?.id ?? null,
      operatorCompanyId: details.operatorCompany?.id ?? null
    };
  }

  getReservationLeft(
    reservation: HotelGridReservationResponse
  ): number {
    const checkIn = this.parseDateTime(reservation.checkIn);
    const visibleStart = checkIn < this.gridStart ? this.gridStart : checkIn;
    return this.roomColumnWidth + this.getTimelineOffset(visibleStart) * this.dayWidth;
  }

  getReservationWidth(
    reservation: HotelGridReservationResponse
  ): number {
    const checkIn = this.parseDateTime(reservation.checkIn);
    const checkOut = this.parseDateTime(reservation.checkOut);

    const visibleStart = checkIn < this.gridStart ? this.gridStart : checkIn;
    const visibleEnd = checkOut > this.gridEnd ? this.gridEnd : checkOut;

    const visibleDuration = this.getTimelineOffset(visibleEnd) - this.getTimelineOffset(visibleStart);

    return Math.max(14, visibleDuration * this.dayWidth - 6);
  }

  getReservationLabel(
    reservation: HotelGridReservationResponse
  ): string {
    return `${reservation.confirmationNumber} В· ${reservation.status}`;
  }

  formatReservationDate(value: string): string {
    const date = this.parseDateTime(value);

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');

    return `${day}.${month} ${hours}:${minutes}`;
  }

  isToday(day: Date): boolean {
    return this.formatDate(day) === this.formatDate(new Date());
  }

  private startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  private addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  }

  private getDaysBetween(start: Date, end: Date): number {
    const startUtc = Date.UTC(
      start.getFullYear(),
      start.getMonth(),
      start.getDate()
    );

    const endUtc = Date.UTC(
      end.getFullYear(),
      end.getMonth(),
      end.getDate()
    );

    return Math.round((endUtc - startUtc) / (1000 * 60 * 60 * 24));
  }

  private getTimelineOffset(date: Date): number {
    const dayStart = this.startOfDay(date);
    const dayOffset = this.getDaysBetween(this.gridStart, dayStart);
    const minutes = date.getHours() * 60 + date.getMinutes();
    return dayOffset + minutes / 1440;
  }

  private parseInputDate(value: string): Date {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  private parseDateTime(value: string): Date {
    const [datePart, timePart = '00:00:00'] = value.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hours = 0, minutes = 0, seconds = 0] = timePart
      .split(':')
      .map(Number);

    return new Date(year, month - 1, day, hours, minutes, seconds || 0);
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }
}

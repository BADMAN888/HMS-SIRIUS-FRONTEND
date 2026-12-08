import { ComponentFixture, TestBed } from '@angular/core/testing';
import { registerLocaleData } from '@angular/common';
import localeUk from '@angular/common/locales/uk';
import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';

registerLocaleData(localeUk);
import { ActivatedRoute, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HotelGridService } from '../../core/services/hotel-grid.service';
import { ReservationService } from '../../core/services/reservation.service';
import { RoomService } from '../../core/services/room.service';
import { HotelContextService } from '../../core/services/hotel-context.service';
import { HotelGrid } from './hotel-grid';
import { HotelGridRoomResponse } from '../../core/models/hotel-grid/hotel-grid-room-response.model';
import { HotelGridReservationResponse } from '../../core/models/hotel-grid/hotel-grid-reservation-response.model';

describe('HotelGrid', () => {
  let fixture: ComponentFixture<HotelGrid>;
  let routerNavigate: ReturnType<typeof vi.fn>;
  let changeRoomSpy: ReturnType<typeof vi.fn>;
  let getGridSpy: ReturnType<typeof vi.fn>;

  const room1 = { id: 1, categoryId: 1, categoryName: 'Standard', roomNumber: '101', hotelId: 7, hotelName: 'Hotel', status: 'AVAILABLE', clean: true } as HotelGridRoomResponse;
  const room2 = { id: 2, categoryId: 1, categoryName: 'Standard', roomNumber: '102', hotelId: 7, hotelName: 'Hotel', status: 'AVAILABLE', clean: true } as HotelGridRoomResponse;

  const baseReservation = {
    id: 55,
    roomId: 1,
    status: 'RESERVED',
    roomLocked: false,
    checkIn: '2026-12-10T14:00:00',
    checkOut: '2026-12-12T12:00:00',
    guestName: 'Test Guest',
    guestFirstName: 'Test',
    guestLastName: 'Guest',
    guestPhone: ''
  } as unknown as HotelGridReservationResponse;

  beforeEach(() => {
    routerNavigate = vi.fn();
    changeRoomSpy = vi.fn(() => of({}));
    getGridSpy = vi.fn(() => of({ rooms: [room1, room2], reservations: [baseReservation], repairs: [] }));

    TestBed.configureTestingModule({
      imports: [HotelGrid],
      providers: [
        { provide: HotelGridService, useValue: { getGrid: getGridSpy } },
        { provide: ReservationService, useValue: { changeRoom: changeRoomSpy } },
        { provide: RoomService, useValue: {} },
        { provide: HotelContextService, useValue: { ready: signal(true), selectedHotelId: signal(7), loadHotels: () => of([]) } },
        { provide: Router, useValue: { navigate: routerNavigate } },
        { provide: ActivatedRoute, useValue: { snapshot: { params: {} } } }
      ]
    });
    fixture = TestBed.createComponent(HotelGrid);
    fixture.detectChanges();
  });

  it('groups rooms by category and sorts category and room labels', () => {
    fixture.componentInstance.rooms.set([
      { categoryId: 2, categoryName: 'Suite', roomNumber: '10', hotelId: 7, hotelName: 'Hotel' },
      { categoryId: 1, categoryName: 'Standard', roomNumber: '2', hotelId: 7, hotelName: 'Hotel' },
      { categoryId: 1, categoryName: 'Standard', roomNumber: '1', hotelId: 7, hotelName: 'Hotel' }
    ] as HotelGridRoomResponse[]);

    expect(fixture.componentInstance.roomGroups().map(group => group.categoryName)).toEqual(['Standard', 'Suite']);
    expect(fixture.componentInstance.roomGroups()[0].rooms.map(room => room.roomNumber)).toEqual(['1', '2']);
    expect(fixture.componentInstance.calculatorHotels()).toEqual([{ id: 7, name: 'Hotel' }]);
  });

  it('opens reservation on short click without dragging', () => {
    const comp = fixture.componentInstance;
    comp.startReservationMove({ button: 0, clientX: 10, clientY: 10, pointerId: 1, stopPropagation: vi.fn(), currentTarget: null } as unknown as PointerEvent, baseReservation, room1);
    comp.onDocumentPointerUp({ clientX: 11, clientY: 11 } as PointerEvent);
    comp.openReservation(baseReservation);

    expect(routerNavigate).toHaveBeenCalledWith(['/reservations', 55]);
    expect(changeRoomSpy).not.toHaveBeenCalled();
  });

  it('highlights target room on drag and moves room via changeRoom without changing dates or navigating', () => {
    const comp = fixture.componentInstance;
    const rowEl = document.createElement('div');
    rowEl.className = 'room-row';
    rowEl.dataset['roomId'] = '2';
    Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [rowEl] });

    comp.startReservationMove({ button: 0, clientX: 10, clientY: 10, pointerId: 1, stopPropagation: vi.fn(), currentTarget: null } as unknown as PointerEvent, baseReservation, room1);
    comp.onDocumentPointerMove({ clientX: 60, clientY: 80, preventDefault: vi.fn() } as unknown as PointerEvent);

    expect(comp.moveTargetRoomId).toBe(2);
    expect(comp.reservationMove?.moved).toBe(true);

    comp.onDocumentPointerUp({ clientX: 60, clientY: 80 } as PointerEvent);
    comp.openReservation(baseReservation);

    expect(changeRoomSpy).toHaveBeenCalledWith(55, 2);
    expect(changeRoomSpy).toHaveBeenCalledTimes(1);
    expect(routerNavigate).not.toHaveBeenCalled();
    expect(comp.moveTargetRoomId).toBeNull();
    expect(comp.reservationMove).toBeNull();
  });

  it('does not call API when dropped on the same room', () => {
    const comp = fixture.componentInstance;
    const rowEl = document.createElement('div');
    rowEl.className = 'room-row';
    rowEl.dataset['roomId'] = '1';
    Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [rowEl] });

    comp.startReservationMove({ button: 0, clientX: 10, clientY: 10, pointerId: 1, stopPropagation: vi.fn(), currentTarget: null } as unknown as PointerEvent, baseReservation, room1);
    comp.onDocumentPointerMove({ clientX: 80, clientY: 10, preventDefault: vi.fn() } as unknown as PointerEvent);
    comp.onDocumentPointerUp({ clientX: 80, clientY: 10 } as PointerEvent);

    expect(changeRoomSpy).not.toHaveBeenCalled();
    expect(comp.moveTargetRoomId).toBeNull();
  });

  it('blocks dragging for roomLocked, COMPLETED, CANCELLED, and NO_SHOW reservations', () => {
    const comp = fixture.componentInstance;
    const locked = { ...baseReservation, roomLocked: true } as HotelGridReservationResponse;
    const completed = { ...baseReservation, status: 'COMPLETED' } as HotelGridReservationResponse;
    const cancelled = { ...baseReservation, status: 'CANCELLED' } as HotelGridReservationResponse;
    const noShow = { ...baseReservation, status: 'NO_SHOW' } as HotelGridReservationResponse;

    for (const res of [locked, completed, cancelled, noShow]) {
      comp.startReservationMove({ button: 0, clientX: 10, clientY: 10, pointerId: 1, stopPropagation: vi.fn(), currentTarget: null } as unknown as PointerEvent, res, room1);
      expect(comp.reservationMove).toBeNull();
    }
  });

  it('clears moving state and sets error when changeRoom fails', () => {
    changeRoomSpy.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Room occupied' } })));
    const comp = fixture.componentInstance;
    const rowEl = document.createElement('div');
    rowEl.className = 'room-row';
    rowEl.dataset['roomId'] = '2';
    Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [rowEl] });

    comp.startReservationMove({ button: 0, clientX: 10, clientY: 10, pointerId: 1, stopPropagation: vi.fn(), currentTarget: null } as unknown as PointerEvent, baseReservation, room1);
    comp.onDocumentPointerMove({ clientX: 50, clientY: 60, preventDefault: vi.fn() } as unknown as PointerEvent);
    comp.onDocumentPointerUp({ clientX: 50, clientY: 60 } as PointerEvent);

    expect(comp.movingReservationId).toBeNull();
    expect(comp.moveTargetRoomId).toBeNull();
    expect(comp.error).toBe('Room occupied');
  });
});

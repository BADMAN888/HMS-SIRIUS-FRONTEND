import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, beforeEach, expect, it, vi } from 'vitest';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { Router } from '@angular/router';
import { ReservationService } from '../../../core/services/reservation.service';
import { FolioService } from '../../../core/services/folio.service';
import { AccrualService } from '../../../core/services/accrual.service';
import { HotelContextService } from '../../../core/services/hotel-context.service';
import { ReservationStatus } from '../../../core/models/enums/reservation-status.enum';
import { FolioStatus } from '../../../core/models/enums/folio-status.enum';
import { InHouseComponent } from './in-house';

describe('InHouseComponent', () => {
  let fixture: ComponentFixture<InHouseComponent>;
  const context = { ready: signal(false), selectedHotelId: signal<number | null>(7), loadHotels: vi.fn(() => of([])) };
  const reservation = (id: number, hotelId: number) => ({ id, room: { hotelId }, primaryGuest: null, guestName: null });
  const reservations = { getByStatus: vi.fn(() => of([reservation(1, 7), reservation(2, 8)])) };
  const folios = { getByHotelId: vi.fn(() => of([
    { status: FolioStatus.OPEN, reservationId: 1, balance: 12.345 },
    { status: FolioStatus.CLOSED, reservationId: 1, balance: 80 }
  ])) };
  const accruals = { getUnassignedByHotelId: vi.fn(() => of([
    { active: true, folioId: null, reservationId: 1, amount: 2.105 },
    { active: false, folioId: null, reservationId: 1, amount: 50 },
    { active: true, folioId: 99, reservationId: 1, amount: 70 }
  ])) };

  beforeEach(() => {
    context.ready.set(false);
    context.selectedHotelId.set(7);
    TestBed.configureTestingModule({
      imports: [InHouseComponent],
      providers: [
        { provide: HotelContextService, useValue: context },
        { provide: ReservationService, useValue: reservations },
        { provide: FolioService, useValue: folios },
        { provide: AccrualService, useValue: accruals },
        { provide: Router, useValue: { navigate: vi.fn() } }
      ]
    });
    fixture = TestBed.createComponent(InHouseComponent);
  });

  it('filters reservations by hotel and calculates only open folio and unattached active accrual totals', () => {
    fixture.componentInstance.loadGuests();

    expect(reservations.getByStatus).toHaveBeenCalledWith(ReservationStatus.IN_HOUSE);
    expect(fixture.componentInstance.guests().map(guest => guest.id)).toEqual([1]);
    expect(fixture.componentInstance.getReservationTotal(1)).toBe(14.46);
    expect(fixture.componentInstance.getReservationTotal(2)).toBe(0);
  });
});

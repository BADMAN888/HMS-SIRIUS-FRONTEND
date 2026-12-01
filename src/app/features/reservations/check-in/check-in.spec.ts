import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router } from '@angular/router';
import { describe, beforeEach, expect, it } from 'vitest';
import { ReservationService } from '../../../core/services/reservation.service';
import { RoomService } from '../../../core/services/room.service';
import { HotelContextService } from '../../../core/services/hotel-context.service';
import { ReservationStatus } from '../../../core/models/enums/reservation-status.enum';
import { ReservationCheckInResponse } from '../../../core/models/reservation/reservation-check-in-response.model';
import { CheckIn } from './check-in';

describe('CheckIn', () => {
  let fixture: ComponentFixture<CheckIn>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CheckIn],
      providers: [
        { provide: ReservationService, useValue: {} },
        { provide: RoomService, useValue: {} },
        { provide: HotelContextService, useValue: { ready: signal(false), selectedHotelId: signal(null), loadHotels: () => ({ subscribe: () => undefined }) } },
        { provide: Router, useValue: { navigate: () => undefined } }
      ]
    });
    fixture = TestBed.createComponent(CheckIn);
  });

  it('counts only reservations that are still reserved as pending check-ins', () => {
    fixture.componentInstance.reservations.set([
      { id: 1, status: ReservationStatus.RESERVED },
      { id: 2, status: ReservationStatus.IN_HOUSE },
      { id: 3, status: ReservationStatus.COMPLETED }
    ].map(item => ({
      confirmationNumber: '', roomId: 1, guestFirstName: '', guestLastName: '', guestMiddleName: null,
      guestName: null, checkIn: '', checkOut: '', comments: [], totalAmount: 0, ...item
    })) as ReservationCheckInResponse[]);

    expect(fixture.componentInstance.pendingCheckIns()).toBe(1);
  });
});

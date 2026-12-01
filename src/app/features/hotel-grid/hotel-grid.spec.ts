import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { describe, beforeEach, expect, it } from 'vitest';
import { HotelGridService } from '../../core/services/hotel-grid.service';
import { ReservationService } from '../../core/services/reservation.service';
import { RoomService } from '../../core/services/room.service';
import { HotelContextService } from '../../core/services/hotel-context.service';
import { HotelGrid } from './hotel-grid';
import { HotelGridRoomResponse } from '../../core/models/hotel-grid/hotel-grid-room-response.model';

describe('HotelGrid', () => {
  let fixture: ComponentFixture<HotelGrid>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HotelGrid],
      providers: [
        { provide: HotelGridService, useValue: {} },
        { provide: ReservationService, useValue: {} },
        { provide: RoomService, useValue: {} },
        { provide: HotelContextService, useValue: { ready: signal(false), selectedHotelId: signal(null), loadHotels: () => ({ subscribe: () => undefined }) } },
        { provide: Router, useValue: { navigate: () => undefined } },
        { provide: ActivatedRoute, useValue: { snapshot: { params: {} } } }
      ]
    });
    fixture = TestBed.createComponent(HotelGrid);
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
});

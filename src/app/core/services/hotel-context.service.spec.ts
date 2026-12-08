import { TestBed } from '@angular/core/testing';
import { describe, beforeEach, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { HotelResponse } from '../models/hotel/hotel-response.model';
import { HotelService } from './hotel.service';
import { HotelContextService } from './hotel-context.service';

const hotels: HotelResponse[] = [
  {
    id: 1,
    hotelName: 'One',
    description: null,
    address: null,
    email: null,
    phone: null,
    checkInTime: null,
    earlyCheckInTime: null,
    checkOutTime: null,
    lateCheckOutTime: null,
    earlyCheckInFeePercent: 0,
    lateCheckOutFeePercent: 0,
    childFreeMaxAge: 6,
    childMaxAge: 12,
    vatPercent: 0,
    touristTaxResidentRate: 0,
    touristTaxNonResidentRate: 0,
    legalEntities: []
  },
  {
    id: 2,
    hotelName: 'Two',
    description: null,
    address: null,
    email: null,
    phone: null,
    checkInTime: null,
    earlyCheckInTime: null,
    checkOutTime: null,
    lateCheckOutTime: null,
    earlyCheckInFeePercent: 0,
    lateCheckOutFeePercent: 0,
    childFreeMaxAge: 6,
    childMaxAge: 12,
    vatPercent: 0,
    touristTaxResidentRate: 0,
    touristTaxNonResidentRate: 0,
    legalEntities: []
  }
];

describe('HotelContextService', () => {
  let service: HotelContextService;
  const hotelApi = { getAll: vi.fn(() => of(hotels)) };

  beforeEach(() => {
    localStorage.clear();
    hotelApi.getAll.mockClear();
    TestBed.configureTestingModule({ providers: [HotelContextService, { provide: HotelService, useValue: hotelApi }] });
  });

  it('loads hotels once and chooses the first available hotel when storage is stale', () => {
    localStorage.setItem('selected_hotel_id', '99');
    service = TestBed.inject(HotelContextService);
    service.loadHotels().subscribe();
    service.loadHotels().subscribe();

    expect(hotelApi.getAll).toHaveBeenCalledTimes(1);
    expect(service.selectedHotelId()).toBe(1);
    expect(service.selectedHotel()?.hotelName).toBe('One');
    expect(localStorage.getItem('selected_hotel_id')).toBe('1');
  });

  it('rejects hotels outside the available list and accepts valid selections', () => {
    service.loadHotels().subscribe();

    expect(service.selectHotel(99)).toBe(false);
    expect(service.selectHotel(2)).toBe(true);
    expect(service.selectedHotelId()).toBe(2);
    expect(service.selectedHotel()?.hotelName).toBe('Two');
  });
});

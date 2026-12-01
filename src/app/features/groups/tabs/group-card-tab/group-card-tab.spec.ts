import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, beforeEach, expect, it } from 'vitest';
import { GroupBookingService } from '../../../../core/services/group-booking.service';
import { HotelContextService } from '../../../../core/services/hotel-context.service';
import { RoomService } from '../../../../core/services/room.service';
import { RoomCategoryService } from '../../../../core/services/room-category.service';
import { RateService } from '../../../../core/services/rate.service';
import { CompanyService } from '../../../../core/services/company.service';
import { GroupCardTab } from './group-card-tab';

describe('GroupCardTab', () => {
  let fixture: ComponentFixture<GroupCardTab>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [GroupCardTab],
      providers: [
        { provide: GroupBookingService, useValue: {} },
        { provide: HotelContextService, useValue: { ready: signal(false), selectedHotelId: signal(null), hotels: signal([]) } },
        { provide: RoomService, useValue: {} },
        { provide: RoomCategoryService, useValue: {} },
        { provide: RateService, useValue: {} },
        { provide: CompanyService, useValue: {} }
      ]
    });
    fixture = TestBed.createComponent(GroupCardTab);
  });

  it('shows a five-page window around the current page and translates group status', () => {
    fixture.componentInstance.totalPages.set(12);
    fixture.componentInstance.page.set(6);

    expect(fixture.componentInstance.pageNumbers()).toEqual([4, 5, 6, 7, 8]);
    expect(fixture.componentInstance.statusLabel('IN_HOUSE')).toBe('Проживає');
  });
});

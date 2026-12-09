import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { Housekeeping } from './housekeeping';
import { HotelContextService } from '../../core/services/hotel-context.service';
import { RoomService } from '../../core/services/room.service';
import { ReservationService } from '../../core/services/reservation.service';
import { RoomUnavailabilityService } from '../../core/services/room-unavailability.service';
import { HousekeepingService } from '../../core/services/housekeeping.service';
import { MeService } from '../../core/services/me.service';
import { HousekeepingTaskStatus } from '../../core/models/housekeeping/housekeeping-task-status.enum';
import { HousekeepingTaskType } from '../../core/models/housekeeping/housekeeping-task-type.enum';
import { RoomStatus } from '../../core/models/enums/room-status.enum';

describe('Housekeeping component', () => {
  it('loads dashboard, staff, plan, and filters tasks', async () => {
    const routerEvents = new Subject();
    const mockHotelContext = {
      hotels: () => [{ id: 1, hotelName: 'Sirius' }],
      selectedHotelId: () => 1,
      ready: () => true,
      loadHotels: () => of([{ id: 1, hotelName: 'Sirius' }])
    };

    const mockTask = {
      id: 10,
      roomId: 100,
      roomNumber: '201',
      floor: 2,
      building: 'A',
      roomStatus: RoomStatus.CLEANING,
      roomClean: false,
      departureReservationId: null,
      departureGuest: null,
      checkOutAt: null,
      arrivalReservationId: null,
      arrivalGuest: 'Іван Петренко',
      checkInAt: '2026-12-08T14:00:00',
      taskType: HousekeepingTaskType.ARRIVAL,
      status: HousekeepingTaskStatus.CLEANED,
      attendantNumber: 1,
      assignedStaffId: 5,
      assignedStaffName: 'Олена',
      priority: 25,
      manualPriority: null,
      estimatedMinutes: 35,
      notes: null,
      overdue: false,
      dueAt: '2026-12-08T14:00:00',
      startedAt: null,
      cleanedAt: '2026-12-08T11:00:00',
      inspectedAt: null,
      cleanedByName: 'Олена',
      inspectedByName: null,
      inspectionNotes: null,
      rejectionReason: null,
      attemptCount: 1,
      completedAt: null,
      checklistCompletedCount: 9,
      checklistTotalCount: 9,
      checklistItems: []
    };

    await TestBed.configureTestingModule({
      imports: [Housekeeping],
      providers: [
        { provide: Router, useValue: { events: routerEvents, url: '/housekeeping/overview', navigate: vi.fn() } },
        { provide: ActivatedRoute, useValue: {} },
        { provide: HotelContextService, useValue: mockHotelContext },
        { provide: RoomService, useValue: { getAllByHotelId: vi.fn(() => of([])) } },
        { provide: ReservationService, useValue: { getByDate: vi.fn(() => of([])) } },
        { provide: RoomUnavailabilityService, useValue: { getByHotelAndPeriod: vi.fn(() => of([])) } },
        {
          provide: HousekeepingService,
          useValue: {
            getDashboard: vi.fn(() => of({
              totalRooms: 10, dirtyRooms: 2, cleaningRooms: 1, awaitingInspectionRooms: 1,
              readyRooms: 6, repairRooms: 0, totalTasksToday: 4, completedTasksToday: 2,
              overdueTasksToday: 0, urgentTasks: [mockTask]
            })),
            getStaff: vi.fn(() => of([])),
            getPlan: vi.fn(() => of({ id: 1, hotelId: 1, serviceDate: '2026-12-08', attendantCount: 2, updatedAt: '', tasks: [mockTask] }))
          }
        },
        { provide: MeService, useValue: { getMe: vi.fn(() => of({ id: 1, role: 'HOTEL_ADMIN', permissions: [] })) } }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(Housekeeping);
    fixture.detectChanges();

    expect(fixture.componentInstance.dashboard()?.totalRooms).toBe(10);
    expect(fixture.componentInstance.inspectionTasks().length).toBe(1);
    expect(fixture.componentInstance.filteredTasks().length).toBe(1);
  });
});

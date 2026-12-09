
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import {
  Component,
  computed,
  effect,
  EventEmitter,
  inject,
  OnInit,
  Output,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import {
  GroupBookingAddReservationsRequest,
  GroupBookingCreateRequest,
  GroupBookingDetails,
  GroupBookingRoomRequest,
  GroupBookingSummary,
  GroupBookingUpdateRequest,
  GroupManager
} from '../../../../core/models/reservation/group-booking.model';

import { RoomResponse } from '../../../../core/models/hotel/room-response.model';
import { RoomCategoryResponse } from '../../../../core/models/hotel/room-category-response.model';
import { RateResponse } from '../../../../core/models/billing/rate-response.model';
import { CompanyResponse } from '../../../../core/models/company-response.model';
import { RoomStatus } from '../../../../core/models/enums/room-status.enum';

import { GroupBookingService } from '../../../../core/services/group-booking.service';
import { HotelContextService } from '../../../../core/services/hotel-context.service';
import { RoomService } from '../../../../core/services/room.service';
import { RoomCategoryService } from '../../../../core/services/room-category.service';
import { RateService } from '../../../../core/services/rate.service';
import { CompanyService } from '../../../../core/services/company.service';

import { apiErrorMessage } from '../../../../core/utils/api-error-message';
import { StayPeriodPicker } from '../../../../shared/stay-period-picker/stay-period-picker';
import { DatePicker } from '../../../../shared/date-picker/date-picker';

export interface GroupReservationItem {
  reservationId?: number;
  roomId: number;
  roomNumber: string;
  categoryId: number;
  categoryName: string;
  paymentCategoryId: number;
  paymentCategoryName: string;
  rateId: number;
  rateName: string;
  guestName: string;
  adults: number;
  children: number;
  checkIn: string;
  checkOut: string;
  taxStatus: string;
  sourceCompanyId: number | null;
  operatorCompanyId: number | null;
  bookingSource: string;
  comment?: string;
  roomLocked: boolean;
  primaryGuestId: number | null;
  balance?: number;
  status?: string;
}

@Component({
  selector: 'app-group-card-tab',
  standalone: true,
  imports: [
    FormsModule,
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    RouterLink,
    StayPeriodPicker,
    DatePicker
  ],
  templateUrl: './group-card-tab.html',
  styleUrl: './group-card-tab.scss'
})
export class GroupCardTab implements OnInit {
  @Output() readonly selectedGroupChange =
    new EventEmitter<GroupBookingDetails | null>();

  @Output() readonly workspaceRequest = new EventEmitter<boolean>();

  private readonly groupsApi = inject(GroupBookingService);
  private readonly hotelContext = inject(HotelContextService);
  private readonly roomApi = inject(RoomService);
  private readonly categoryApi = inject(RoomCategoryService);
  private readonly rateApi = inject(RateService);
  private readonly companyApi = inject(CompanyService);

  readonly hotels = this.hotelContext.hotels;
  readonly hotelId = this.hotelContext.selectedHotelId;

  readonly rooms = signal<RoomResponse[]>([]);
  readonly categories = signal<RoomCategoryResponse[]>([]);
  readonly rates = signal<RateResponse[]>([]);
  readonly companies = signal<CompanyResponse[]>([]);
  readonly managers = signal<GroupManager[]>([]);

  readonly pageContent = signal<GroupBookingSummary[]>([]);
  readonly selected = signal<GroupBookingDetails | null>(null);
  readonly isCreateMode = signal(false);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly addingBookings = signal(false);

  readonly error = signal('');
  readonly notice = signal('');

  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);
  readonly endedGroups = signal(false);

  query = '';
  fromDate = '';
  toDate = '';

  groupName = '';
  checkIn = '';
  checkOut = '';

  readonly adults = signal(2);
  readonly children = signal(0);

  operatorCompanyId: number | null = null;
  sourceCompanyId: number | null = null;
  rateId: number | null = null;
  managerId: number | null = null;

  contactName = '';
  contactPhone = '';
  contactEmail = '';
  notes = '';

  readonly b2CheckIn = signal('');
  readonly b2CheckOut = signal('');

  readonly b2RoomCategoryId = signal<number | null>(null);

  b2RateId: number | null = null;
  b2AutoAccrual = '';
  b2OperatorCompanyId: number | null = null;
  b2SourceCompanyId: number | null = null;
  b2TaxStatus = 'RESIDENT';
  b2BookingSource = 'Пряме бронювання';
  b2Comment = '';
  b2Adults = 1;
  b2Children = 0;
  b2BookingCount = 1;

  readonly bookings = signal<GroupReservationItem[]>([]);

  readonly editingGuestIndex = signal<number | null>(null);
  readonly editingRoomIndex = signal<number | null>(null);

  readonly rowAvailableRooms = signal<RoomResponse[]>([]);
  readonly loadingRowRooms = signal(false);

  readonly totalBookedRooms = computed(() => this.bookings().length);

  readonly totalBookedAdults = computed(() =>
    this.bookings().reduce(
      (sum, item) => sum + Number(item.adults || 0),
      0
    )
  );

  readonly totalBookedChildren = computed(() =>
    this.bookings().reduce(
      (sum, item) => sum + Number(item.children || 0),
      0
    )
  );

  readonly adultsExceeded = computed(
    () => this.totalBookedAdults() > this.adults()
  );

  readonly childrenExceeded = computed(
    () => this.totalBookedChildren() > this.children()
  );

  readonly isBalanceZero = computed(() => {
    const balance = this.selected()?.group?.balance;

    if (balance === null || balance === undefined) {
      return false;
    }

    return Number(balance) === 0;
  });

  readonly isCancelled = computed(
    () => this.selected()?.group?.status === 'CANCELLED'
  );

  readonly isCompleted = computed(
    () => this.selected()?.group?.status === 'COMPLETED'
  );

  readonly selectedHotelName = computed(() => {
    const id = this.hotelId();
    const hotel = this.hotels().find(item => item.id === id);

    return hotel ? hotel.hotelName : 'Готель не обрано';
  });

  private lastLoadedHotelId: number | null | undefined;
  private groupRequestVersion = 0;
  private preserveGroupForHotelId: number | null = null;

  readonly b2Rates = computed(() => {
    const categoryId = this.b2RoomCategoryId();

    if (!categoryId) {
      return this.rates();
    }

    return this.rates().filter(
      rate => rate.active && rate.categoryId === categoryId
    );
  });

  constructor() {
    effect(() => {
      if (!this.hotelContext.ready()) {
        return;
      }

      const hotelId = this.hotelContext.selectedHotelId();

      if (hotelId === this.lastLoadedHotelId) {
        return;
      }

      this.lastLoadedHotelId = hotelId;
      this.groupRequestVersion++;

      this.categories.set([]);
      this.managers.set([]);
      this.pageContent.set([]);

      if (this.preserveGroupForHotelId === hotelId) {
        this.preserveGroupForHotelId = null;
      } else {
        this.closeCard();
      }

      if (hotelId !== null) {
        this.loadHotelData(hotelId);
      } else {
        this.page.set(0);
        this.totalPages.set(0);
        this.totalElements.set(0);
      }

      this.loadGroups(0);
    });
  }

  ngOnInit(): void {
    this.loading.set(true);

    forkJoin({
      hotels: this.hotelContext.loadHotels(),
      rooms: this.roomApi.getAll(),
      rates: this.rateApi.getAll(),
      companies: this.companyApi.getAll()
    }).subscribe({
      next: data => {
        this.rooms.set(data.rooms ?? []);
        this.rates.set(data.rates ?? []);
        this.companies.set(data.companies ?? []);
        this.loading.set(false);
      },
      error: error => {
        this.loading.set(false);
        this.fail(error);
      }
    });
  }

  adjustCounter(
    field: 'adults' | 'children' | 'b2Adults' | 'b2Children' | 'b2BookingCount',
    delta: number,
    min: number,
    max: number
  ): void {
    if (field === 'adults' || field === 'children') {
      const target = field === 'adults' ? this.adults : this.children;

      target.update(value =>
        Math.min(max, Math.max(min, (value || 0) + delta))
      );

      return;
    }

    this[field] = Math.min(
      max,
      Math.max(min, (this[field] || 0) + delta)
    );
  }

  toggleEndedGroups(): void {
    this.endedGroups.update(value => !value);
    this.loadGroups(0);
  }

  clearFilters(): void {
    this.query = '';
    this.fromDate = '';
    this.toDate = '';
    this.loadGroups(0);
  }

  loadHotelData(hotelId: number): void {
    this.categoryApi.getAllByHotelId(hotelId).subscribe({
      next: items => {
        if (this.hotelContext.selectedHotelId() === hotelId) {
          this.categories.set(items);
        }
      },
      error: error => {
        if (this.hotelContext.selectedHotelId() === hotelId) {
          this.fail(error);
        }
      }
    });

    this.groupsApi.getManagers(hotelId).subscribe({
      next: managers => {
        if (this.hotelContext.selectedHotelId() === hotelId) {
          this.managers.set(managers);
        }
      },
      error: () => {
        if (this.hotelContext.selectedHotelId() === hotelId) {
          this.managers.set([]);
        }
      }
    });
  }

  changeHotel(value: string | number): void {
    const id = Number(value) || null;
    this.hotelContext.selectHotel(id);
  }

  loadGroups(page: number): void {
    const hotelId = this.hotelId();

    if (hotelId === null) {
      this.pageContent.set([]);
      this.loading.set(false);
      return;
    }

    const requestVersion = ++this.groupRequestVersion;

    this.loading.set(true);

    this.groupsApi.search(
      this.query,
      this.fromDate,
      this.toDate,
      page,
      hotelId,
      this.endedGroups()
    ).subscribe({
      next: result => {
        if (
          requestVersion !== this.groupRequestVersion ||
          this.hotelContext.selectedHotelId() !== hotelId
        ) {
          return;
        }

        this.pageContent.set(result.content);
        this.page.set(result.page);
        this.totalPages.set(result.totalPages);
        this.totalElements.set(result.totalElements);
        this.loading.set(false);
      },
      error: error => {
        if (
          requestVersion !== this.groupRequestVersion ||
          this.hotelContext.selectedHotelId() !== hotelId
        ) {
          return;
        }

        this.loading.set(false);
        this.fail(error);
      }
    });
  }

  openGroup(group: GroupBookingSummary): void {
    this.loading.set(true);
    this.error.set('');
    this.notice.set('');

    this.groupsApi.get(group.id).subscribe({
      next: details => {
        this.selected.set(details);
        this.isCreateMode.set(false);
        this.selectedGroupChange.emit(details);
        this.populateGroupFields(details);
        this.loading.set(false);
      },
      error: error => {
        this.loading.set(false);
        this.fail(error);
      }
    });
  }

  restoreGroupDetails(details: GroupBookingDetails): void {
    this.selected.set(details);
    this.isCreateMode.set(false);
    this.populateGroupFields(details);
  }

  startCreateGroup(): void {
    this.selected.set(null);
    this.selectedGroupChange.emit(null);
    this.isCreateMode.set(true);
    this.workspaceRequest.emit(true);

    this.error.set('');
    this.notice.set('');

    const today = new Date();
    const tomorrow = new Date();

    tomorrow.setDate(today.getDate() + 1);

    const todayStr = this.formatIsoDate(today);
    const tomorrowStr = this.formatIsoDate(tomorrow);

    this.groupName = '';
    this.checkIn = todayStr;
    this.checkOut = tomorrowStr;

    this.adults.set(2);
    this.children.set(0);

    this.operatorCompanyId = null;
    this.sourceCompanyId = null;
    this.rateId = null;
    this.managerId = null;

    this.contactName = '';
    this.contactPhone = '';
    this.contactEmail = '';
    this.notes = '';

    this.b2CheckIn.set(`${todayStr}T14:00`);
    this.b2CheckOut.set(`${tomorrowStr}T12:00`);

    this.b2RoomCategoryId.set(null);
    this.b2RateId = null;
    this.b2AutoAccrual = '';

    this.b2OperatorCompanyId = null;
    this.b2SourceCompanyId = null;

    this.b2TaxStatus = 'RESIDENT';
    this.b2BookingSource = 'Пряме бронювання';
    this.b2Comment = '';

    this.b2Adults = 1;
    this.b2Children = 0;
    this.b2BookingCount = 1;

    this.bookings.set([]);
  }

  closeCard(): void {
    this.selected.set(null);
    this.isCreateMode.set(false);

    this.selectedGroupChange.emit(null);
    this.workspaceRequest.emit(false);

    this.error.set('');
    this.notice.set('');

    this.loadGroups(this.page());
  }

  private populateGroupFields(details: GroupBookingDetails): void {
    const group = details.group;

    if (group.hotelId && group.hotelId !== this.hotelId()) {
      this.preserveGroupForHotelId = group.hotelId;
      this.hotelContext.selectHotel(group.hotelId);
    }

    this.groupName = group.groupName || '';
    this.checkIn = group.checkIn ? group.checkIn.slice(0, 10) : '';
    this.checkOut = group.checkOut ? group.checkOut.slice(0, 10) : '';

    this.adults.set(group.adults ?? group.guestCount ?? 2);
    this.children.set(group.children ?? 0);

    this.operatorCompanyId = group.operatorCompanyId ?? null;
    this.sourceCompanyId = group.sourceCompanyId ?? null;
    this.rateId = group.rateId ?? null;
    this.managerId = group.managerId ?? null;

    this.contactName = group.organizerName || '';
    this.contactPhone = group.contactPhone || '';
    this.contactEmail = group.contactEmail || '';
    this.notes = details.notes || '';

    const checkInDateTime = group.checkIn
      ? group.checkIn.length >= 16
        ? group.checkIn.slice(0, 16)
        : `${this.checkIn}T14:00`
      : '';

    const checkOutDateTime = group.checkOut
      ? group.checkOut.length >= 16
        ? group.checkOut.slice(0, 16)
        : `${this.checkOut}T12:00`
      : '';

    this.b2CheckIn.set(checkInDateTime);
    this.b2CheckOut.set(checkOutDateTime);

    this.b2OperatorCompanyId = this.operatorCompanyId;
    this.b2SourceCompanyId = this.sourceCompanyId;
    this.b2RateId = this.rateId;

    const mapped: GroupReservationItem[] =
      (details.reservations ?? []).map(reservationItem => {
        const reservation = reservationItem.reservation;

        const roomCategory = this.categories().find(
          category => category.id === reservation.room?.categoryId
        );

        const paymentCategory = this.categories().find(
          category => category.id === reservation.paymentCategoryId
        );

        return {
          reservationId: reservation.id,
          roomId: reservation.room?.id ?? 0,
          roomNumber: reservation.room?.roomNumber ?? '—',
          categoryId: reservation.room?.categoryId ?? 0,
          categoryName: roomCategory?.name ?? '—',
          paymentCategoryId: reservation.paymentCategoryId ?? 0,
          paymentCategoryName:
            reservation.paymentCategoryName ||
            paymentCategory?.name ||
            '—',
          rateId: reservation.rate?.id ?? 0,
          rateName: reservation.rate?.name ?? '—',
          guestName: reservation.guestName || 'Без імені',
          adults: reservation.adults,
          children: reservation.children,
          checkIn: reservation.checkIn,
          checkOut: reservation.checkOut,
          taxStatus: reservation.taxStatus || 'RESIDENT',
          sourceCompanyId: reservation.sourceCompany?.id ?? null,
          operatorCompanyId: reservation.operatorCompany?.id ?? null,
          bookingSource: reservation.bookingSource || '—',
          roomLocked: reservation.roomLocked ?? false,
          primaryGuestId: reservation.primaryGuest?.id ?? null,
          balance: reservationItem.balance,
          status: reservation.status
        };
      });

    this.bookings.set(mapped);
  }

  onB2CategoryChange(categoryId: number | null): void {
    this.b2RoomCategoryId.set(categoryId);

    const availableRates = this.b2Rates();

    if (availableRates.length) {
      this.b2RateId = availableRates[0].id;
    } else {
      this.b2RateId = null;
    }
  }

  addBookingsFromBlock2(): void {
    this.error.set('');
    this.notice.set('');

    const hotelId = this.hotelId();
    const roomCategoryId = this.b2RoomCategoryId();

    if (!hotelId) {
      this.error.set('Оберіть готель.');
      return;
    }

    if (!roomCategoryId) {
      this.error.set('Оберіть категорію номеру у 2 блоці.');
      return;
    }

    if (!this.b2RateId) {
      this.error.set('Оберіть прайскурант у 2 блоці.');
      return;
    }

    const checkInDateTime = this.toDateTime(this.b2CheckIn());
    const checkOutDateTime = this.toDateTime(this.b2CheckOut());

    if (
      !checkInDateTime ||
      !checkOutDateTime ||
      new Date(checkOutDateTime) <= new Date(checkInDateTime)
    ) {
      this.error.set(
        'Перевірте період та час заїзду/виїзду у 2 блоці.'
      );
      return;
    }

    const count = Math.max(
      1,
      Math.min(50, Number(this.b2BookingCount || 1))
    );

    const adultsPerRoom = Math.max(1, Number(this.b2Adults || 1));
    const childrenPerRoom = Math.max(0, Number(this.b2Children || 0));

    const newTotalAdults =
      this.totalBookedAdults() + count * adultsPerRoom;

    const newTotalChildren =
      this.totalBookedChildren() + count * childrenPerRoom;

    if (newTotalAdults > this.adults()) {
      this.error.set(
        `Помилка: загальна кількість дорослих (${newTotalAdults}) ` +
        `не може перевищувати кількість дорослих у 1 блоці (${this.adults()}).`
      );
      return;
    }

    if (newTotalChildren > this.children()) {
      this.error.set(
        `Помилка: загальна кількість дітей (${newTotalChildren}) ` +
        `не може перевищувати кількість дітей у 1 блоці (${this.children()}).`
      );
      return;
    }

    this.addingBookings.set(true);

    this.groupsApi.getAvailableRooms(
      hotelId,
      roomCategoryId,
      checkInDateTime,
      checkOutDateTime
    ).subscribe({
      next: serverRooms => {
        this.addingBookings.set(false);

        const overlappingUsedRoomIds = new Set(
          this.bookings()
            .filter(
              booking =>
                booking.roomId > 0 &&
                booking.checkIn < checkOutDateTime &&
                booking.checkOut > checkInDateTime
            )
            .map(booking => booking.roomId)
        );

        const availableRooms = (serverRooms ?? []).filter(
          room => !overlappingUsedRoomIds.has(room.id)
        );

        if (availableRooms.length < count) {
          this.error.set(
            `Недостатньо вільних номерів у вибраній категорії на цей період: ` +
            `доступно ${availableRooms.length}, потрібно ${count}.`
          );
          return;
        }

        const category = this.categories().find(
          item => item.id === roomCategoryId
        );

        const paymentCategoryId = roomCategoryId;

        const rate = this.rates().find(
          item => item.id === this.b2RateId
        );

        const newItems: GroupReservationItem[] = [];

        for (let i = 0; i < count; i++) {
          const room = availableRooms[i];
          const guestNumber = this.bookings().length + i + 1;

          newItems.push({
            roomId: room.id,
            roomNumber: room.roomNumber,
            categoryId: roomCategoryId,
            categoryName: category?.name ?? '—',
            paymentCategoryId,
            paymentCategoryName: category?.name ?? '—',
            rateId: this.b2RateId!,
            rateName: rate
              ? `${rate.name} (${rate.currentPrice} ${rate.currency})`
              : '—',
            guestName: this.contactName
              ? `${this.contactName} (Гість ${guestNumber})`
              : `Гість ${guestNumber}`,
            adults: adultsPerRoom,
            children: childrenPerRoom,
            checkIn: checkInDateTime,
            checkOut: checkOutDateTime,
            taxStatus: this.b2TaxStatus,
            sourceCompanyId: this.b2SourceCompanyId,
            operatorCompanyId: this.b2OperatorCompanyId,
            bookingSource: this.b2BookingSource,
            comment: this.b2Comment,
            roomLocked: false,
            primaryGuestId: null
          });
        }

        this.bookings.update(current => [...current, ...newItems]);

        this.notice.set(
          `Додано ${newItems.length} бронювань до 3 блоку (підібрано вільні номери).`
        );
      },
      error: error => {
        this.addingBookings.set(false);
        this.fail(error);
      }
    });
  }

  removeBooking(index: number): void {
    this.bookings.update(
      current => current.filter((_, currentIndex) => currentIndex !== index)
    );

    if (this.editingGuestIndex() === index) {
      this.editingGuestIndex.set(null);
    }

    if (this.editingRoomIndex() === index) {
      this.editingRoomIndex.set(null);
    }
  }

  startEditGuest(index: number): void {
    this.editingGuestIndex.set(index);

    setTimeout(() => {
      const input = document.querySelector(
        '.guest-edit-input'
      ) as HTMLInputElement;

      input?.focus();
      input?.select();
    }, 50);
  }

  stopEditGuest(): void {
    this.editingGuestIndex.set(null);
  }

  openRoomSelector(index: number): void {
    const item = this.bookings()[index];

    if (!item) {
      return;
    }

    const hotelId = this.hotelId();

    if (!hotelId || !item.categoryId) {
      return;
    }

    if (this.editingRoomIndex() === index) {
      this.editingRoomIndex.set(null);
      return;
    }

    this.editingRoomIndex.set(index);
    this.loadingRowRooms.set(true);

    this.groupsApi.getAvailableRooms(
      hotelId,
      item.categoryId,
      item.checkIn,
      item.checkOut
    ).subscribe({
      next: serverRooms => {
        this.loadingRowRooms.set(false);

        const otherAssignedRoomIds = new Set(
          this.bookings()
            .filter(
              (booking, bookingIndex) =>
                bookingIndex !== index &&
                booking.roomId > 0 &&
                booking.checkIn < item.checkOut &&
                booking.checkOut > item.checkIn
            )
            .map(booking => booking.roomId)
        );

        const available = (serverRooms ?? []).filter(
          room => !otherAssignedRoomIds.has(room.id)
        );

        if (
          item.roomId &&
          !available.some(room => room.id === item.roomId)
        ) {
          const currentRoom = this.rooms().find(
            room => room.id === item.roomId
          );

          if (currentRoom) {
            available.unshift(currentRoom);
          }
        }

        this.rowAvailableRooms.set(available);
      },
      error: error => {
        this.loadingRowRooms.set(false);
        this.fail(error);
      }
    });
  }

  onRoomSelected(index: number, newRoomId: number): void {
    const room = this.rowAvailableRooms().find(
      item => item.id === Number(newRoomId)
    );

    if (room) {
      this.bookings.update(list => {
        const updated = [...list];

        updated[index] = {
          ...updated[index],
          roomId: room.id,
          roomNumber: room.roomNumber
        };

        return updated;
      });
    }

    this.editingRoomIndex.set(null);
  }

  closeRoomSelector(): void {
    this.editingRoomIndex.set(null);
  }

  saveGroup(): void {
    this.error.set('');
    this.notice.set('');

    const hotelId = this.hotelId();

    if (!hotelId) {
      this.error.set('Оберіть готель.');
      return;
    }

    if (!this.groupName.trim()) {
      this.error.set('Вкажіть назву групи.');
      return;
    }

    if (
      !this.checkIn ||
      !this.checkOut ||
      new Date(this.checkOut) <= new Date(this.checkIn)
    ) {
      this.error.set(
        'Вкажіть коректні дати заїзду та виїзду групи в 1 блоці.'
      );
      return;
    }

    if (this.adultsExceeded()) {
      this.error.set(
        `Помилка: кількість дорослих у заброньованих номерах ` +
        `(${this.totalBookedAdults()}) перевищує вказану в 1 блоці ` +
        `(${this.adults()})!`
      );
      return;
    }

    if (this.childrenExceeded()) {
      this.error.set(
        `Помилка: кількість дітей у заброньованих номерах ` +
        `(${this.totalBookedChildren()}) перевищує вказану в 1 блоці ` +
        `(${this.children()})!`
      );
      return;
    }

    this.saving.set(true);

    const cleanPhone = this.contactPhone
      ? this.contactPhone.replace(/[\s\-()]/g, '')
      : '';

    if (this.isCreateMode() || !this.selected()) {
      const reservations: GroupBookingRoomRequest[] =
        this.bookings().map(booking => ({
          roomId: booking.roomId,
          rateId: booking.rateId,
          paymentCategoryId: booking.paymentCategoryId,
          primaryGuestId: booking.primaryGuestId,
          guestIds: booking.primaryGuestId
            ? [booking.primaryGuestId]
            : [],
          adults: Number(booking.adults),
          children: Number(booking.children),
          roomLocked: booking.roomLocked,
          guestName: booking.guestName.trim(),
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          taxStatus: booking.taxStatus,
          sourceCompanyId: booking.sourceCompanyId,
          operatorCompanyId: booking.operatorCompanyId,
          bookingSource: booking.bookingSource,
          comment: booking.comment
        }));

      const request: GroupBookingCreateRequest = {
        hotelId,
        groupName: this.groupName.trim(),
        organizerName: this.contactName.trim(),
        contactPhone: cleanPhone,
        contactEmail: this.contactEmail.trim() || null,
        checkIn: `${this.checkIn}T14:00:00`,
        checkOut: `${this.checkOut}T12:00:00`,
        notes: this.notes.trim(),
        externalBookingNumber: '',
        bookingSource: this.b2BookingSource,
        taxStatus: 'RESIDENT',
        sourceCompanyId: this.sourceCompanyId,
        operatorCompanyId: this.operatorCompanyId,
        rateId: this.rateId,
        managerId: this.managerId,
        adults: Number(this.adults()),
        children: Number(this.children()),
        reservations
      };

      this.groupsApi.create(request).subscribe({
        next: details => {
          this.saving.set(false);

          this.selected.set(details);
          this.isCreateMode.set(false);

          this.selectedGroupChange.emit(details);

          this.populateGroupFields(details);

          this.notice.set(
            `Групу ${details.group.groupName} ` +
            `(${details.group.reference}) успішно збережено.`
          );

          this.loadGroups(0);
        },
        error: error => {
          this.saving.set(false);
          this.fail(error);
        }
      });

      return;
    }

    const existingGroup = this.selected()!.group;

    const updateRequest: GroupBookingUpdateRequest = {
      groupName: this.groupName.trim(),
      organizerName: this.contactName.trim(),
      contactPhone: cleanPhone,
      contactEmail: this.contactEmail.trim() || null,
      checkIn: `${this.checkIn}T14:00:00`,
      checkOut: `${this.checkOut}T12:00:00`,
      notes: this.notes.trim(),
      sourceCompanyId: this.sourceCompanyId,
      operatorCompanyId: this.operatorCompanyId,
      rateId: this.rateId,
      managerId: this.managerId,
      adults: Number(this.adults()),
      children: Number(this.children())
    };

    const newDrafts = this.bookings().filter(
      booking => !booking.reservationId
    );

    this.groupsApi.update(existingGroup.id, updateRequest).subscribe({
      next: updatedDetails => {
        if (newDrafts.length > 0) {
          const addRequest: GroupBookingAddReservationsRequest = {
            reservations: newDrafts.map(booking => ({
              roomId: booking.roomId,
              rateId: booking.rateId,
              paymentCategoryId: booking.paymentCategoryId,
              primaryGuestId: booking.primaryGuestId,
              guestIds: booking.primaryGuestId
                ? [booking.primaryGuestId]
                : [],
              adults: Number(booking.adults),
              children: Number(booking.children),
              roomLocked: booking.roomLocked,
              guestName: booking.guestName.trim(),
              checkIn: booking.checkIn,
              checkOut: booking.checkOut,
              taxStatus: booking.taxStatus,
              sourceCompanyId: booking.sourceCompanyId,
              operatorCompanyId: booking.operatorCompanyId,
              bookingSource: booking.bookingSource,
              comment: booking.comment
            }))
          };

          this.groupsApi.addReservations(
            existingGroup.id,
            addRequest
          ).subscribe({
            next: finalDetails => {
              this.saving.set(false);

              this.selected.set(finalDetails);
              this.selectedGroupChange.emit(finalDetails);

              this.populateGroupFields(finalDetails);

              this.notice.set(
                'Зміни та нові бронювання групи успішно збережено.'
              );

              this.loadGroups(this.page());
            },
            error: error => {
              this.saving.set(false);
              this.fail(error);
            }
          });
        } else {
          this.saving.set(false);

          this.selected.set(updatedDetails);
          this.selectedGroupChange.emit(updatedDetails);

          this.populateGroupFields(updatedDetails);

          this.notice.set('Дані групи успішно оновлено.');

          this.loadGroups(this.page());
        }
      },
      error: error => {
        this.saving.set(false);
        this.fail(error);
      }
    });
  }

  cancelGroup(): void {
    const details = this.selected();

    if (!details) {
      return;
    }

    if (
      !confirm(
        `Ви дійсно бажаєте анулювати групу ` +
        `"${details.group.groupName}" та всі її бронювання?`
      )
    ) {
      return;
    }

    this.saving.set(true);
    this.error.set('');

    this.groupsApi.cancel(details.group.id).subscribe({
      next: result => {
        this.saving.set(false);

        this.selected.set(result);
        this.selectedGroupChange.emit(result);

        this.populateGroupFields(result);

        this.notice.set('Групу успішно анульовано.');

        this.loadGroups(this.page());
      },
      error: error => {
        this.saving.set(false);
        this.fail(error);
      }
    });
  }

  closeGroup(): void {
    const details = this.selected();

    if (!details) {
      return;
    }

    if (!this.isBalanceZero()) {
      this.error.set(
        'Неможливо закрити групу: баланс має дорівнювати 0.00 ₴.'
      );
      return;
    }

    if (!confirm(`Закрити групу "${details.group.groupName}"?`)) {
      return;
    }

    this.saving.set(true);
    this.error.set('');

    this.groupsApi.close(details.group.id).subscribe({
      next: result => {
        this.saving.set(false);

        this.selected.set(result);
        this.selectedGroupChange.emit(result);

        this.populateGroupFields(result);

        this.notice.set('Групу успішно закрито.');

        this.loadGroups(this.page());
      },
      error: error => {
        this.saving.set(false);
        this.fail(error);
      }
    });
  }

  statusLabel(status: string): string {
    return (
      {
        CONFIRMED: 'Підтверджена',
        IN_HOUSE: 'Проживає',
        PARTIAL: 'Частково завершена',
        COMPLETED: 'Завершена',
        CANCELLED: 'Скасована'
      }[status] ?? status
    );
  }

  pageNumbers(): number[] {
    const total = this.totalPages();
    const start = Math.max(
      0,
      Math.min(this.page() - 2, total - 5)
    );

    return Array.from(
      { length: Math.min(5, total) },
      (_, index) => start + index
    );
  }

  private formatIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private toDateTime(value: string): string {
    return value.length === 16 ? `${value}:00` : value;
  }

  private fail(error: unknown): void {
    this.error.set(
      apiErrorMessage(
        error,
        'Не вдалося виконати операцію з груповим бронюванням.'
      )
    );
  }
}

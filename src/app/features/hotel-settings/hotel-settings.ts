import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { forkJoin } from 'rxjs';
import { HotelContextService } from '../../core/services/hotel-context.service';
import { HotelService } from '../../core/services/hotel.service';
import { RoomService } from '../../core/services/room.service';
import { RoomCategoryService } from '../../core/services/room-category.service';
import { RoomUnavailabilityService } from '../../core/services/room-unavailability.service';
import { LegalEntityService } from '../../core/services/legal-entity.service';
import { HotelRequest } from '../../core/models/hotel/hotel-request.model';
import { HotelResponse } from '../../core/models/hotel/hotel-response.model';
import { RoomResponse } from '../../core/models/hotel/room-response.model';
import { RoomCategoryResponse } from '../../core/models/hotel/room-category-response.model';
import { LegalEntityResponse } from '../../core/models/legal-entity-response.model';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { RoomRequest } from '../../core/models/hotel/room-request.model';
import { RoomCategoryRequest } from '../../core/models/hotel/room-category-request.model';
import { RoomUnavailabilityRequest } from '../../core/models/hotel/room-unavailability-request.model';
import { RoomUnavailabilityResponse } from '../../core/models/hotel/room-unavailability-response.model';
import { RoomCleanlinessRequest } from '../../core/models/hotel/room-cleanliness-request.model';
import { RoomStatus } from '../../core/models/enums/room-status.enum';
import { RoomView } from '../../core/models/enums/room-view.enum';
import { RoomUnavailabilityStatus } from '../../core/models/enums/room-unavailability-status.enum';
import { MeService } from '../../core/services/me.service';
import { MeResponse } from '../../core/models/user.model';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { HotelInformationTab as HotelInformationTabComponent } from './tabs/hotel-information-tab/hotel-information-tab';
import { RoomsTab as RoomsTabComponent } from './tabs/rooms-tab/rooms-tab';
import { LegalEntitiesTab as LegalEntitiesTabComponent } from './tabs/legal-entities-tab/legal-entities-tab';
import { UsersTab as UsersTabComponent } from './tabs/users-tab/users-tab';

@Component({
  selector: 'app-hotel-settings',
  standalone: true,
  imports: [FormsModule, MatIconModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './hotel-settings.html',
  styleUrl: './hotel-settings.scss'
})
export class HotelSettings implements OnInit {
  private readonly hotelContext = inject(HotelContextService);
  private readonly hotelsApi = inject(HotelService);
  private readonly roomsApi = inject(RoomService);
  private readonly categoriesApi = inject(RoomCategoryService);
  private readonly unavailabilityApi = inject(RoomUnavailabilityService);
  private readonly legalApi = inject(LegalEntityService);
  private readonly meApi = inject(MeService);
  private activeUsersTab: UsersTabComponent | null = null;

  readonly hotels = this.hotelContext.hotels;
  readonly hotel = this.hotelContext.selectedHotel;
  readonly me = signal<MeResponse | null>(null);
  readonly categories = signal<RoomCategoryResponse[]>([]);
  readonly rooms = signal<RoomResponse[]>([]);
  readonly legalEntities = signal<LegalEntityResponse[]>([]);
  readonly unavailable = signal<RoomUnavailabilityResponse[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  readonly RoomStatus = RoomStatus;
  readonly RoomView = RoomView;
  readonly UnavailabilityStatus = RoomUnavailabilityStatus;
  readonly roomStatuses = Object.values(RoomStatus);
  readonly roomViews = Object.values(RoomView);

  hotelForm: HotelRequest = this.emptyHotel();
  categoryForm: RoomCategoryRequest = this.emptyCategory();
  roomForm: RoomRequest = this.emptyRoom();
  editingCategory: number | null = null;
  editingRoom: number | null = null;
  selectedRoomId: number | null = null;
  unavailabilityForm: RoomUnavailabilityRequest = { roomId: 0, status: RoomUnavailabilityStatus.OUT_OF_SERVICE, startAt: '', endAt: '', reason: '' };
  legalIds = new Set<number>();

  private lastLoadedHotelId: number | null | undefined;

  constructor() {
    effect(() => {
      if (!this.hotelContext.ready()) return;
      const hotel = this.hotelContext.selectedHotel();
      if (hotel?.id === this.lastLoadedHotelId) return;
      this.lastLoadedHotelId = hotel?.id ?? null;
      this.clearHotelData();
      if (hotel) this.applyHotel(hotel);
    });
  }

  ngOnInit(): void {
    this.busy.set(true);
    this.meApi.getMe().subscribe({
      next: me => { this.me.set(me); if (this.activeUsersTab) this.activeUsersTab.currentUserId = me.id; },
      error: () => this.me.set(null)
    });
    this.hotelContext.loadHotels().subscribe({
      next: hotels => { if (!hotels.length) this.busy.set(false); },
      error: e => this.fail(e)
    });
  }

  canManageUsers(): boolean {
    const me = this.me();
    const role = me?.role;
    return role === 'ADMIN' || role === 'HOTEL_ADMIN' || Boolean(me?.permissions?.includes('USERS_MANAGE'));
  }

  onTabActivate(instance: unknown): void {
    if (
      instance instanceof HotelInformationTabComponent
      || instance instanceof RoomsTabComponent
      || instance instanceof LegalEntitiesTabComponent
    ) {
      instance.tab = this;
    } else if (instance instanceof UsersTabComponent) {
      this.activeUsersTab = instance;
      instance.hotelId = this.hotel()?.id ?? null;
      instance.currentUserId = this.me()?.id ?? null;
    }
  }

  onTabDeactivate(instance: unknown): void {
    if (instance instanceof UsersTabComponent) this.activeUsersTab = null;
  }

  private emptyHotel(): HotelRequest {
    return { hotelName: '', description: '', address: '', email: '', phone: '', checkInTime: '', earlyCheckInTime: '', checkOutTime: '', lateCheckOutTime: '' };
  }

  private emptyCategory(): RoomCategoryRequest {
    return {
      name: '',
      description: '',
      countOfBeds: 1,
      hotelId: this.hotel()?.id ?? 0,
      areaSqm: null,
      maxAdults: 2,
      maxChildren: 1,
      bedType: '',
      amenities: ''
    };
  }

  private emptyRoom(): RoomRequest {
    return {
      roomNumber: '',
      floor: 1,
      status: RoomStatus.INSPECTED,
      roomView: RoomView.CITY,
      hotelId: this.hotel()?.id ?? 0,
      categoryId: 0,
      building: ''
    };
  }

  selectHotel(hotel: HotelResponse): void { this.hotelContext.selectHotel(hotel.id); }

  private applyHotel(hotel: HotelResponse): void {
    this.hotelForm = {
      hotelName: hotel.hotelName,
      description: hotel.description ?? '',
      phone: hotel.phone ?? '',
      email: hotel.email ?? '',
      address: hotel.address ?? '',
      checkInTime: hotel.checkInTime ?? '',
      earlyCheckInTime: hotel.earlyCheckInTime ?? '',
      checkOutTime: hotel.checkOutTime ?? '',
      lateCheckOutTime: hotel.lateCheckOutTime ?? ''
    };
    this.legalIds = new Set((hotel.legalEntities ?? []).map(item => item.id));
    this.categoryForm = { ...this.emptyCategory(), hotelId: hotel.id };
    this.roomForm = { ...this.emptyRoom(), hotelId: hotel.id };
    this.busy.set(true);
    forkJoin({
      cats: this.categoriesApi.getAllByHotelId(hotel.id),
      rooms: this.roomsApi.getAllByHotelId(hotel.id),
      legal: this.legalApi.getAll()
    }).subscribe({
      next: x => {
        if (this.hotelContext.selectedHotelId() !== hotel.id) return;
        this.categories.set(x.cats ?? []);
        this.rooms.set(x.rooms ?? []);
        this.legalEntities.set((x.legal ?? []).filter(item => item.active));
        this.busy.set(false);
      },
      error: e => { if (this.hotelContext.selectedHotelId() === hotel.id) this.fail(e); }
    });
  }

  private clearHotelData(): void {
    this.categories.set([]);
    this.rooms.set([]);
    this.legalEntities.set([]);
    this.unavailable.set([]);
    this.selectedRoomId = null;
    this.legalIds.clear();
    this.error.set('');
    this.notice.set('');
    this.busy.set(false);
  }

  saveHotel(): void {
    const h = this.hotel();
    if (!h) return;
    this.run(this.hotelsApi.updateHotel(h.id, this.hotelForm), updated => {
      this.hotelContext.updateHotel(updated);
      this.notice.set('Інформацію про готель збережено.');
    });
  }

  toggleLegal(id: number, checked: boolean): void { checked ? this.legalIds.add(id) : this.legalIds.delete(id); }

  saveLegalEntities(): void {
    const h = this.hotel();
    if (!h) return;
    this.run(this.hotelsApi.setLegalEntities(h.id, [...this.legalIds]), updated => {
      this.hotelContext.updateHotel(updated);
      this.notice.set('Юридичні особи оновлено.');
    });
  }

  refreshLegalEntities(): void {
    this.legalApi.getAll().subscribe({
      next: list => this.legalEntities.set((list ?? []).filter(item => item.active)),
      error: e => this.fail(e)
    });
  }

  saveCategory(): void {
    const h = this.hotel();
    if (!h || !this.categoryForm.name.trim() || this.categoryForm.countOfBeds < 1) return;
    const req = { ...this.categoryForm, hotelId: h.id };
    const op = this.editingCategory ? this.categoriesApi.update(this.editingCategory, req) : this.categoriesApi.create(req);
    this.run(op, () => {
      this.categoryForm = this.emptyCategory();
      this.editingCategory = null;
      this.loadHotelData(h.id);
      this.notice.set('Категорію збережено.');
    });
  }

  editCategory(c: RoomCategoryResponse): void {
    this.editingCategory = c.id;
    this.categoryForm = {
      name: c.name,
      description: c.description ?? '',
      countOfBeds: c.countOfBeds,
      hotelId: c.hotelId,
      areaSqm: c.areaSqm ?? null,
      maxAdults: c.maxAdults ?? 2,
      maxChildren: c.maxChildren ?? 1,
      bedType: c.bedType ?? '',
      amenities: c.amenities ?? ''
    };
  }

  cancelCategory(): void { this.editingCategory = null; this.categoryForm = this.emptyCategory(); }

  deleteCategory(c: RoomCategoryResponse): void {
    if (this.rooms().some(r => r.categoryId === c.id) || !confirm(`Видалити категорію «${c.name}»?`)) return;
    this.run(this.categoriesApi.delete(c.id), () => { this.loadHotelData(c.hotelId); this.notice.set('Категорію видалено.'); });
  }

  saveRoom(): void {
    const h = this.hotel();
    if (!h || !this.roomForm.roomNumber.trim() || !this.roomForm.categoryId) return;
    const req = { ...this.roomForm, hotelId: h.id };
    const op = this.editingRoom ? this.roomsApi.update(this.editingRoom, req) : this.roomsApi.create(req);
    this.run(op, () => {
      this.roomForm = this.emptyRoom();
      this.editingRoom = null;
      this.loadHotelData(h.id);
      this.notice.set('Номер збережено.');
    });
  }

  editRoom(r: RoomResponse): void {
    this.editingRoom = r.id;
    this.roomForm = {
      roomNumber: r.roomNumber,
      floor: r.floor,
      status: r.status,
      roomView: r.roomView,
      hotelId: r.hotelId ?? this.hotel()?.id ?? 0,
      categoryId: r.categoryId ?? 0,
      building: r.building ?? ''
    };
  }

  cancelRoom(): void { this.editingRoom = null; this.roomForm = this.emptyRoom(); }

  deleteRoom(r: RoomResponse): void {
    if (!confirm(`Видалити номер ${r.roomNumber}?`)) return;
    this.run(this.roomsApi.delete(r.id), () => { this.loadHotelData(r.hotelId ?? this.hotel()!.id); this.notice.set('Номер видалено.'); });
  }

  toggleCleanliness(r: RoomResponse): void {
    const request: RoomCleanlinessRequest = { clean: !r.clean };
    this.run(this.roomsApi.updateRoomCleanliness(r.id, request), () => {
      this.loadHotelData(r.hotelId ?? this.hotel()!.id);
      this.notice.set('Стан чистоти оновлено.');
    });
  }

  saveUnavailability(): void {
    const h = this.hotel();
    if (!h || this.unavailabilityForm.endAt <= this.unavailabilityForm.startAt || !this.unavailabilityForm.reason.trim()) return;
    this.run(this.unavailabilityApi.create({ ...this.unavailabilityForm, roomId: this.selectedRoomId ?? this.unavailabilityForm.roomId }), () => {
      this.loadUnavailable();
      this.notice.set('Період недоступності додано.');
    });
  }

  showRoom(r: RoomResponse): void {
    this.selectedRoomId = r.id;
    this.unavailabilityForm = { roomId: r.id, status: RoomUnavailabilityStatus.OUT_OF_SERVICE, startAt: '', endAt: '', reason: '' };
    this.unavailabilityApi.getByRoomId(r.id).subscribe({ next: x => this.unavailable.set(x ?? []), error: e => this.fail(e) });
  }

  roomLabel(id: number): string { return this.rooms().find(r => r.id === id)?.roomNumber ?? ''; }
  closeRoomDetails(): void { this.selectedRoomId = null; this.unavailable.set([]); }

  finishUnavailability(x: RoomUnavailabilityResponse): void {
    this.run(this.unavailabilityApi.finishEarly(x.id), () => { this.loadUnavailable(); this.notice.set('Недоступність завершено.'); });
  }

  private loadUnavailable(): void {
    const id = this.selectedRoomId;
    if (id) this.unavailabilityApi.getByRoomId(id).subscribe({ next: x => this.unavailable.set(x ?? []), error: e => this.fail(e) });
  }

  private loadHotelData(id: number): void {
    forkJoin({ cats: this.categoriesApi.getAllByHotelId(id), rooms: this.roomsApi.getAllByHotelId(id) }).subscribe({
      next: x => { this.categories.set(x.cats ?? []); this.rooms.set(x.rooms ?? []); },
      error: e => this.fail(e)
    });
  }

  categoryName(id: number | null): string { return this.categories().find(c => c.id === id)?.name ?? '—'; }

  private run<T>(source: import('rxjs').Observable<T>, success: (value: T) => void): void {
    this.busy.set(true); this.error.set(''); this.notice.set('');
    source.subscribe({ next: value => { this.busy.set(false); success(value); }, error: e => this.fail(e) });
  }

  private fail(e: unknown): void {
    this.busy.set(false);
    this.error.set(apiErrorMessage(e, 'Операція не вдалася. Перевірте дані та доступ до API.'));
  }
}

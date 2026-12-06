import { Component, Input, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import type { HotelSettings } from '../../hotel-settings';
import { RoomService } from '../../../../core/services/room.service';
import { RoomStatus } from '../../../../core/models/enums/room-status.enum';
import { RoomView } from '../../../../core/models/enums/room-view.enum';
import { RoomCategoryResponse } from '../../../../core/models/hotel/room-category-response.model';
import { RoomResponse } from '../../../../core/models/hotel/room-response.model';
import { apiErrorMessage } from '../../../../core/utils/api-error-message';

const AMENITY_OPTIONS = [
  'Wi-Fi',
  'Кондиціонер',
  'Балкон',
  'Міні-бар',
  'Сейф',
  'Телевізор',
  'Фен',
  'Робочий стіл',
  'Чайник / кавоварка',
  'Ванна'
];

const BED_TYPE_OPTIONS = [
  'King',
  'Queen',
  'Twin',
  '2 односпальні + диван',
  'Двоспальне + додаткове ліжко'
];

const ROOM_VIEW_LABELS: Record<RoomView, string> = {
  [RoomView.CITY]: 'На місто',
  [RoomView.GARDEN]: 'На сад / двір',
  [RoomView.STREET]: 'На вулицю',
  [RoomView.PANORAMIC]: 'Панорамний'
};

@Component({
  selector: 'app-rooms-tab',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './rooms-tab.html',
  styleUrl: './rooms-tab.scss'
})
export class RoomsTab {
  private readonly roomsApi = inject(RoomService);

  @Input({ required: true }) tab!: HotelSettings;

  readonly amenityOptions = AMENITY_OPTIONS;
  readonly bedTypeOptions = BED_TYPE_OPTIONS;
  readonly bulkMode = signal(false);
  readonly bulkCreating = signal(false);

  bulkForm = {
    prefix: '',
    startNumber: 201,
    endNumber: 210,
    floor: 2,
    categoryId: 0,
    roomView: RoomView.CITY,
    building: ''
  };

  startNewCategory(): void {
    this.tab.cancelCategory();
  }

  selectCategory(category: RoomCategoryResponse): void {
    this.tab.editCategory(category);
  }

  categoryRoomCount(categoryId: number): number {
    return this.tab.rooms().filter(r => r.categoryId === categoryId).length;
  }

  selectedAmenities(): string[] {
    const raw = this.tab.categoryForm.amenities ?? '';
    return raw
      .split(',')
      .map(item => item.trim())
      .filter(Boolean);
  }

  hasAmenity(amenity: string): boolean {
    return this.selectedAmenities().some(item => item.toLowerCase() === amenity.toLowerCase());
  }

  toggleAmenity(amenity: string, checked: boolean): void {
    const current = this.selectedAmenities();
    const filtered = current.filter(item => item.toLowerCase() !== amenity.toLowerCase());
    const next = checked ? [...filtered, amenity] : filtered;
    this.tab.categoryForm.amenities = next.join(', ');
  }

  startNewRoom(): void {
    this.bulkMode.set(false);
    this.tab.cancelRoom();
  }

  selectRoom(room: RoomResponse): void {
    this.bulkMode.set(false);
    this.tab.editRoom(room);
  }

  openBulkCreate(): void {
    this.tab.cancelRoom();
    this.bulkMode.set(true);
    if (!this.bulkForm.categoryId && this.tab.categories().length) {
      this.bulkForm.categoryId = this.tab.categories()[0].id;
    }
  }

  closeBulkCreate(): void {
    this.bulkMode.set(false);
  }

  roomViewLabel(view: RoomView): string {
    return ROOM_VIEW_LABELS[view] ?? view;
  }

  bulkPreviewNumbers(): string[] {
    const start = Number(this.bulkForm.startNumber);
    const end = Number(this.bulkForm.endNumber);
    if (!Number.isInteger(start) || !Number.isInteger(end) || end < start || end - start > 99) {
      return [];
    }
    const prefix = this.bulkForm.prefix.trim();
    const list: string[] = [];
    for (let n = start; n <= end; n++) {
      list.push(`${prefix}${n}`);
    }
    return list;
  }

  createBulkRooms(): void {
    const hotel = this.tab.hotel();
    if (!hotel) return;

    const numbers = this.bulkPreviewNumbers();
    if (!numbers.length) {
      this.tab.error.set('Вкажіть коректний діапазон номерів (максимум 100 за раз).');
      return;
    }
    if (!this.bulkForm.categoryId) {
      this.tab.error.set('Оберіть категорію для масового створення номерів.');
      return;
    }

    const existing = new Set(this.tab.rooms().map(r => r.roomNumber.trim().toLowerCase()));
    const toCreate = numbers.filter(num => !existing.has(num.toLowerCase()));
    if (!toCreate.length) {
      this.tab.error.set('Усі номери з цього діапазону вже існують.');
      return;
    }

    this.bulkCreating.set(true);
    this.tab.error.set('');
    this.tab.notice.set('');

    const requests = toCreate.map(roomNumber =>
      this.roomsApi.create({
        roomNumber,
        floor: Number(this.bulkForm.floor) || 1,
        status: RoomStatus.AVAILABLE,
        roomView: this.bulkForm.roomView,
        hotelId: hotel.id,
        categoryId: Number(this.bulkForm.categoryId),
        building: this.bulkForm.building.trim() || null
      })
    );

    forkJoin(requests).subscribe({
      next: created => {
        this.roomsApi.getAllByHotelId(hotel.id).subscribe({
          next: rooms => {
            this.tab.rooms.set(rooms ?? []);
            this.bulkCreating.set(false);
            this.bulkMode.set(false);
            this.tab.notice.set(`Створено номерів: ${created.length}.`);
          },
          error: () => {
            this.bulkCreating.set(false);
            this.bulkMode.set(false);
            this.tab.notice.set(`Створено номерів: ${created.length}.`);
          }
        });
      },
      error: e => {
        this.bulkCreating.set(false);
        this.tab.error.set(apiErrorMessage(e, 'Не вдалося створити номери.'));
      }
    });
  }
}

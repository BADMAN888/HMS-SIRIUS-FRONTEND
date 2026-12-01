import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, catchError, finalize, of, shareReplay, tap, throwError } from 'rxjs';
import { HotelResponse } from '../models/hotel/hotel-response.model';
import { HotelService } from './hotel.service';
import { apiErrorMessage } from '../utils/api-error-message';

@Injectable({ providedIn: 'root' })
export class HotelContextService {
  private readonly hotelService = inject(HotelService);
  private readonly storageKey = 'selected_hotel_id';
  private hotelsLoaded = false;
  private hotelsRequest$: Observable<HotelResponse[]> | null = null;

  readonly hotels = signal<HotelResponse[]>([]);
  readonly selectedHotelId = signal<number | null>(this.readStoredHotelId());
  readonly selectedHotel = computed(
    () => this.hotels().find(hotel => hotel.id === this.selectedHotelId()) ?? null
  );
  readonly loading = signal(false);
  readonly ready = signal(false);
  readonly error = signal<string | null>(null);

  loadHotels(forceRefresh = false): Observable<HotelResponse[]> {
    if (!forceRefresh && this.hotelsLoaded) return of(this.hotels());
    if (this.hotelsRequest$) return this.hotelsRequest$;

    this.loading.set(true);
    this.error.set(null);
    this.hotelsRequest$ = this.hotelService.getAll().pipe(
      tap(hotels => {
        const availableHotels = hotels ?? [];
        this.hotels.set(availableHotels);
        this.hotelsLoaded = true;

        const storedId = this.selectedHotelId();
        const selectedExists = availableHotels.some(hotel => hotel.id === storedId);
        if (!selectedExists) {
          this.setSelectedHotelId(availableHotels[0]?.id ?? null);
        }
        this.ready.set(true);
      }),
      catchError(error => {
        this.error.set(apiErrorMessage(error, 'Не вдалося завантажити список доступних готелів.'));
        return throwError(() => error);
      }),
      finalize(() => {
        this.loading.set(false);
        this.hotelsRequest$ = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false })
    );

    return this.hotelsRequest$;
  }

  selectHotel(id: number | null): boolean {
    if (id === null) {
      this.setSelectedHotelId(null);
      return true;
    }

    if (!Number.isInteger(id) || !this.hotels().some(hotel => hotel.id === id)) {
      return false;
    }

    this.setSelectedHotelId(id);
    return true;
  }

  updateHotel(updatedHotel: HotelResponse): void {
    this.hotels.update(hotels => hotels.map(hotel => hotel.id === updatedHotel.id ? updatedHotel : hotel));
  }

  private setSelectedHotelId(id: number | null): void {
    this.selectedHotelId.set(id);
    if (id === null) {
      localStorage.removeItem(this.storageKey);
    } else {
      localStorage.setItem(this.storageKey, String(id));
    }
  }

  private readStoredHotelId(): number | null {
    const stored = localStorage.getItem(this.storageKey);
    if (!stored || !/^\d+$/.test(stored)) return null;
    const id = Number(stored);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }
}

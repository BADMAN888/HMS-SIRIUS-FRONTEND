import { Component, effect, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Nationality } from '../../core/models/enums/nationality.enum';
import { ProfileResponse } from '../../core/models/profile/profile-response.model';
import { ProfileService, SimilarProfilePair } from '../../core/services/profile.service';
import { HotelContextService } from '../../core/services/hotel-context.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { DatePicker } from '../../shared/date-picker/date-picker';

@Component({
  selector: 'app-guests',
  standalone: true,
  imports: [FormsModule, DatePicker],
  templateUrl: './guests.html',
  styleUrl: './guests.scss'
})
export class Guests implements OnInit {
  private readonly profileService = inject(ProfileService);
  private readonly hotelContext = inject(HotelContextService);
  readonly profiles = signal<ProfileResponse[]>([]);
  readonly totalElements = signal(0);
  readonly totalPages = signal(0);
  readonly page = signal(0);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly duplicateScan = signal(false);
  readonly duplicatesSearched = signal(false);
  readonly similarPairs = signal<SimilarProfilePair[]>([]);
  readonly nationalities = Object.values(Nationality);
  private lastHotelId: number | null | undefined;
  private searchVersion = 0;

  constructor() {
    effect(() => {
      if (!this.hotelContext.ready()) return;
      const hotelId = this.hotelContext.selectedHotelId();
      if (hotelId === this.lastHotelId) return;
      this.lastHotelId = hotelId;
      this.searchVersion++;
      this.profiles.set([]);
      this.similarPairs.set([]);
      this.duplicatesSearched.set(false);
      if (hotelId !== null) this.search();
    });
  }

  firstName = '';
  lastName = '';
  middleName = '';
  phone = '';
  email = '';
  dateOfBirth = '';
  nationality = '';
  vip = '';
  blacklisted = '';

  ngOnInit(): void { this.hotelContext.loadHotels().subscribe({ error: error => this.error.set(apiErrorMessage(error, 'Не вдалося завантажити доступні готелі.')) }); }

  search(page = 0): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (hotelId === null) { this.profiles.set([]); this.totalElements.set(0); this.totalPages.set(0); this.loading.set(false); return; }
    const requestVersion = ++this.searchVersion;
    this.loading.set(true);
    this.error.set('');
    const filters = {
      firstName: this.firstName.trim() || null,
      lastName: this.lastName.trim() || null,
      middleName: this.middleName.trim() || null,
      phone: this.phone.trim() || null,
      email: this.email.trim() || null,
      dateOfBirth: this.dateOfBirth || null,
      nationality: this.nationality || null,
      vip: this.vip === '' ? null : this.vip === 'true',
      blacklisted: this.blacklisted === '' ? null : this.blacklisted === 'true',
      hotelId
    };
    this.profileService.search(filters, page).subscribe({
      next: result => {
        if (requestVersion !== this.searchVersion || this.hotelContext.selectedHotelId() !== hotelId) return;
        this.profiles.set(result.content);
        this.page.set(result.page);
        this.totalPages.set(result.totalPages);
        this.totalElements.set(result.totalElements);
        this.loading.set(false);
      },
      error: error => {
        if (requestVersion !== this.searchVersion || this.hotelContext.selectedHotelId() !== hotelId) return;
        this.loading.set(false);
        this.error.set(apiErrorMessage(error, 'Не вдалося завантажити профайли.'));
      }
    });
  }

  findDuplicates(): void {
    this.duplicateScan.set(true);
    this.error.set('');
    const hotelId = this.hotelContext.selectedHotelId();
    if (hotelId === null) { this.duplicateScan.set(false); return; }
    this.profileService.findSimilar(hotelId).subscribe({
      next: pairs => { if (this.hotelContext.selectedHotelId() !== hotelId) return; this.similarPairs.set(pairs); this.duplicatesSearched.set(true); this.duplicateScan.set(false); },
      error: error => { if (this.hotelContext.selectedHotelId() !== hotelId) return; this.duplicateScan.set(false); this.error.set(error?.error?.message || 'Не вдалося знайти схожі профайли.'); }
    });
  }

  merge(pair: SimilarProfilePair, keep: ProfileResponse, duplicate: ProfileResponse): void {
    const label = `${this.fullName(duplicate)} (#${duplicate.id})`;
    if (!window.confirm(`Об’єднати ${label} у профайл ${this.fullName(keep)} (#${keep.id})? Усі бронювання, документи та фінансові зв’язки буде перенесено.`)) return;
    this.loading.set(true);
    this.error.set('');
    this.profileService.merge(keep.id, duplicate.id).subscribe({
      next: () => {
        this.loading.set(false);
        this.success.set(`Профайли об’єднано. Основний профайл: ${this.fullName(keep)} (#${keep.id}).`);
        this.similarPairs.update(items => items.filter(item => item !== pair));
        this.search(this.page());
      },
      error: error => { this.loading.set(false); this.error.set(error?.error?.message || 'Не вдалося об’єднати профайли.'); }
    });
  }

  fullName(profile: ProfileResponse): string {
    return [profile.firstName, profile.middleName, profile.lastName].filter(Boolean).join(' ') || `Профайл №${profile.id}`;
  }

  pageNumbers(): number[] {
    const total = this.totalPages();
    const start = Math.max(0, Math.min(this.page() - 2, total - 5));
    return Array.from({ length: Math.min(5, total) }, (_, index) => start + index);
  }
}

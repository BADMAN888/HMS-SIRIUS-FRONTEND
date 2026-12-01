import { DatePipe } from '@angular/common';
import { Component, Input, OnChanges, SimpleChanges, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { ProfileResponse } from '../../../../core/models/profile/profile-response.model';
import { GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { ReservationResponse } from '../../../../core/models/reservation/reservation-response.model';
import { ProfileService } from '../../../../core/services/profile.service';

export interface RoomGuestProfileEntry {
  profile: ProfileResponse;
  isPrimary: boolean;
}

export interface GroupRoomGuests {
  reservationId: number;
  confirmationNumber: string;
  roomNumber: string;
  categoryName: string;
  checkIn: string;
  checkOut: string;
  status: string;
  fallbackGuestName: string | null;
  profiles: RoomGuestProfileEntry[];
}

@Component({
  selector: 'app-guests-tab',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './guests-tab.html',
  styleUrl: './guests-tab.scss'
})
export class GuestsTab implements OnChanges {
  private readonly profileService = inject(ProfileService);

  @Input() group: GroupBookingDetails | null = null;

  readonly loading = signal(false);
  readonly searchQuery = signal('');
  readonly rooms = signal<GroupRoomGuests[]>([]);
  private loadSequence = 0;

  readonly filteredRooms = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const all = this.rooms();
    if (!query) return all;
    return all.filter(room =>
      room.roomNumber.toLowerCase().includes(query)
      || room.confirmationNumber.toLowerCase().includes(query)
      || (room.fallbackGuestName ?? '').toLowerCase().includes(query)
      || room.profiles.some(entry =>
        this.fullName(entry.profile).toLowerCase().includes(query)
        || (entry.profile.phoneNumber ?? '').toLowerCase().includes(query)
        || (entry.profile.email ?? '').toLowerCase().includes(query)
      )
    );
  });

  readonly totalProfilesCount = computed(() =>
    this.rooms().reduce((sum, room) => sum + room.profiles.length, 0)
  );

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['group']) {
      this.loadRoomProfiles();
    }
  }

  private loadRoomProfiles(): void {
    this.loadSequence++;
    const currentSeq = this.loadSequence;
    const reservations = (this.group?.reservations ?? []).map(item => item.reservation);
    if (reservations.length === 0) {
      this.rooms.set([]);
      this.loading.set(false);
      return;
    }

    const knownProfiles = new Map<number, ProfileResponse>();
    const missingIds = new Set<number>();

    for (const reservation of reservations) {
      if (reservation.primaryGuest) {
        knownProfiles.set(reservation.primaryGuest.id, reservation.primaryGuest);
      }
      for (const guestId of reservation.guestIds ?? []) {
        if (!knownProfiles.has(guestId)) {
          missingIds.add(guestId);
        }
      }
    }

    if (missingIds.size === 0) {
      this.rooms.set(this.buildRooms(reservations, knownProfiles));
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    const requests = Array.from(missingIds).map(id =>
      this.profileService.getById(id).pipe(
        map(profile => ({ id, profile })),
        catchError(() => of({ id, profile: null as ProfileResponse | null }))
      )
    );

    forkJoin(requests).subscribe(results => {
      if (currentSeq !== this.loadSequence) return;
      for (const result of results) {
        if (result.profile) {
          knownProfiles.set(result.id, result.profile);
        }
      }
      this.rooms.set(this.buildRooms(reservations, knownProfiles));
      this.loading.set(false);
    });
  }

  private buildRooms(
    reservations: ReservationResponse[],
    knownProfiles: Map<number, ProfileResponse>
  ): GroupRoomGuests[] {
    return reservations.map(reservation => {
      const entries: RoomGuestProfileEntry[] = [];
      const seen = new Set<number>();

      if (reservation.primaryGuest) {
        seen.add(reservation.primaryGuest.id);
        entries.push({ profile: reservation.primaryGuest, isPrimary: true });
      }

      for (const guestId of reservation.guestIds ?? []) {
        if (seen.has(guestId)) continue;
        const profile = knownProfiles.get(guestId);
        if (profile) {
          seen.add(guestId);
          entries.push({ profile, isPrimary: false });
        }
      }

      return {
        reservationId: reservation.id,
        confirmationNumber: reservation.confirmationNumber,
        roomNumber: reservation.room?.roomNumber || '—',
        categoryName: reservation.paymentCategoryName || '—',
        checkIn: reservation.checkIn,
        checkOut: reservation.checkOut,
        status: reservation.status,
        fallbackGuestName: reservation.guestName,
        profiles: entries
      };
    });
  }

  fullName(profile: ProfileResponse): string {
    return [profile.lastName, profile.firstName, profile.middleName].filter(Boolean).join(' ').trim() || 'Без імені';
  }

  initials(profile: ProfileResponse): string {
    const first = (profile.firstName || '').trim().charAt(0);
    const last = (profile.lastName || '').trim().charAt(0);
    return (last + first).toUpperCase() || '?';
  }
}

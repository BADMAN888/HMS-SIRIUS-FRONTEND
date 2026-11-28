import { Component, inject, OnInit, signal } from '@angular/core';
import {
  RouterLink,
  RouterLinkActive,
  RouterOutlet
} from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../core/auth/auth.service';
import { HotelService } from '../../core/services/hotel.service';
import { HotelResponse } from '../../core/models/hotel/hotel-response.model';

interface NavItem {
  label: string;
  icon: string;
  route: string;
}

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    MatIconModule
  ],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss'
})
export class MainLayout implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly hotelService = inject(HotelService);
  protected readonly hotels = signal<HotelResponse[]>([]);
  protected readonly selectedHotelId = signal<number | null>(null);
  protected readonly hotelMenuOpen = signal(false);
  private readonly selectedHotelKey = 'selected_hotel_id';

  protected get selectedHotelName(): string {
    return this.hotels().find(hotel => hotel.id === this.selectedHotelId())?.hotelName ?? 'Оберіть готель';
  }

  ngOnInit(): void {
    const savedHotelId = Number(localStorage.getItem(this.selectedHotelKey));
    this.selectedHotelId.set(Number.isInteger(savedHotelId) && savedHotelId > 0 ? savedHotelId : null);
    this.hotelService.getAll().subscribe({
      next: hotels => {
        this.hotels.set(hotels ?? []);
        const selectedExists = hotels.some(hotel => hotel.id === this.selectedHotelId());
        if (!selectedExists && hotels.length) this.selectHotel(hotels[0].id);
      }
    });
  }

  protected selectHotel(value: string | number): void {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) return;
    this.selectedHotelId.set(id);
    localStorage.setItem(this.selectedHotelKey, String(id));
    this.hotelMenuOpen.set(false);
  }

  protected toggleHotelMenu(): void {
    this.hotelMenuOpen.update(open => !open);
  }

  protected closeHotelMenu(): void {
    this.hotelMenuOpen.set(false);
  }

  protected readonly navItems: NavItem[] = [
    {
      label: 'In House',
      icon: 'home',
      route: '/in-house'
    },
    {
      label: 'Hotel Grid',
      icon: 'calendar_month',
      route: '/hotel-grid'
    },
    {
      label: 'Check-In',
      icon: 'login',
      route: '/reservations/check-in'
    },
    {
      label: 'Check-Out',
      icon: 'logout',
      route: '/reservations/check-out'
    },
    {
      label: 'Search',
      icon: 'search',
      route: '/search'
    },
    {
      label: 'Касовий журнал',
      icon: 'account_balance_wallet',
      route: '/finance'
    },
    {
      label: 'Housekeeping',
      icon: 'bed',
      route: '/housekeeping'
    },
    {
      label: 'Reports',
      icon: 'bar_chart',
      route: '/reports'
    },
    {
      label: 'Guests',
      icon: 'group',
      route: '/guests'
    },
    {
      label: 'Groops',
      icon: 'groups',
      route: '/groups'
    },
    {
      label: 'Hotel',
      icon: 'apartment',
      route: '/hotel'
    },
    {
      label: 'Pricing',
      icon: 'sell',
      route: '/pricing'
    },
    {
      label: 'Settings',
      icon: 'settings',
      route: '/settings'
    }
  ];

  protected onLogout(): void {
    this.authService.logout();
  }
}

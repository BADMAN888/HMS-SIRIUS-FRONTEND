import { Component, inject, OnInit, signal } from '@angular/core';
import {
  RouterLink,
  RouterLinkActive,
  RouterOutlet
} from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../core/auth/auth.service';
import { HotelContextService } from '../../core/services/hotel-context.service';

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
  private readonly hotelContext = inject(HotelContextService);
  protected readonly hotels = this.hotelContext.hotels;
  protected readonly selectedHotelId = this.hotelContext.selectedHotelId;
  protected readonly hotelMenuOpen = signal(false);

  protected get selectedHotelName(): string {
    return this.hotelContext.selectedHotel()?.hotelName ?? 'Оберіть готель';
  }

  ngOnInit(): void {
    this.hotelContext.loadHotels().subscribe({ error: () => undefined });
  }

  protected selectHotel(value: string | number): void {
    const id = Number(value);
    if (!this.hotelContext.selectHotel(id)) return;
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
      label: 'Бухгалтерія',
      icon: 'account_balance',
      route: '/accounting'
    },
    {
      label: 'Компанії',
      icon: 'corporate_fare',
      route: '/companies'
    }
  ];

  protected onLogout(): void {
    this.authService.logout();
  }
}

import { Component, OnInit, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { HotelContextService } from '../../core/services/hotel-context.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';

@Component({
  selector: 'app-pricing-settings',
  standalone: true,
  imports: [MatIconModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './pricing-settings.html',
  styleUrl: './pricing-settings.scss'
})
export class PricingSettings implements OnInit {
  private readonly hotelContext = inject(HotelContextService);

  readonly hotel = this.hotelContext.selectedHotel;
  readonly error = signal('');

  ngOnInit(): void {
    this.hotelContext.loadHotels().subscribe({
      error: e => this.error.set(apiErrorMessage(e, 'Не вдалося завантажити готелі.'))
    });
  }
}

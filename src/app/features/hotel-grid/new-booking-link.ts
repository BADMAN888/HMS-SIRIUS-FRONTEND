import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-new-booking-link',
  standalone: true,
  imports: [RouterLink],
  template: '<a class="new-booking-button" routerLink="/reservations/new">Нове бронювання</a>',
  styleUrl: './new-booking-link.scss'
})
export class NewBookingLink {}

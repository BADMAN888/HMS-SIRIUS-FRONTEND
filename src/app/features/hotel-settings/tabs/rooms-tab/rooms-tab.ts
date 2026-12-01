import { DatePipe } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { HotelSettings } from '../../hotel-settings';

@Component({
  selector: 'app-rooms-tab',
  standalone: true,
  imports: [FormsModule, DatePipe],
  templateUrl: './rooms-tab.html',
  styleUrl: './rooms-tab.scss'
})
export class RoomsTab {
  @Input({ required: true }) tab!: HotelSettings;
}

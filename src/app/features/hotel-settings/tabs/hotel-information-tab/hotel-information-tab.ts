import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { HotelSettings } from '../../hotel-settings';

@Component({
  selector: 'app-hotel-information-tab',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './hotel-information-tab.html',
  styleUrl: './hotel-information-tab.scss'
})
export class HotelInformationTab {
  @Input({ required: true }) tab!: HotelSettings;
}

import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { DatePicker } from '../../../../shared/date-picker/date-picker';
import { PricingSettings } from '../../pricing-settings';

@Component({
  selector: 'app-calendar-tab',
  standalone: true,
  imports: [DecimalPipe, FormsModule, MatIconModule, DatePicker],
  templateUrl: './calendar-tab.html',
  styleUrl: '../../pricing-settings.scss'
})
export class CalendarTab {
  readonly tab = inject(PricingSettings);
}

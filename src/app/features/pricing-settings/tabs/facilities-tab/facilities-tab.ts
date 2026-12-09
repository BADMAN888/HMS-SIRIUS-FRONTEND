import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { DatePicker } from '../../../../shared/date-picker/date-picker';
import { PricingSettings } from '../../pricing-settings';

@Component({
  selector: 'app-facilities-tab',
  standalone: true,
  imports: [DecimalPipe, FormsModule, MatIconModule, DatePicker],
  templateUrl: './facilities-tab.html',
  styleUrl: '../../pricing-settings.scss'
})
export class FacilitiesTab {
  readonly tab = inject(PricingSettings);
}

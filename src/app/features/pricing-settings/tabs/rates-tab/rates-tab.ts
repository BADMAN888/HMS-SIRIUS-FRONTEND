import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { DatePicker } from '../../../../shared/date-picker/date-picker';
import { PricingSettings } from '../../pricing-settings';
import { PriceListsTab } from '../price-lists-tab/price-lists-tab';

@Component({
  selector: 'app-rates-tab',
  standalone: true,
  imports: [DecimalPipe, FormsModule, MatIconModule, DatePicker, PriceListsTab],
  templateUrl: './rates-tab.html',
  styleUrls: ['../../pricing-settings.scss', './rates-tab.scss']
})
export class RatesTab {
  readonly tab = inject(PricingSettings);
}

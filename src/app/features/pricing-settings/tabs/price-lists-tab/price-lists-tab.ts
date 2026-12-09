import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { PricingSettings } from '../../pricing-settings';

@Component({
  selector: 'app-price-lists-tab',
  standalone: true,
  imports: [DecimalPipe, FormsModule, MatIconModule],
  templateUrl: './price-lists-tab.html',
  styleUrl: '../../pricing-settings.scss'
})
export class PriceListsTab {
  readonly tab = inject(PricingSettings);
}

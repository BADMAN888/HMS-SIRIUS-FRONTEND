import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccountingSettingsBase } from '../../shared/accounting-settings.base';
import { TouristTaxRules } from './tourist-tax-rules';

@Component({
  selector: 'app-tourist-tax-tab', standalone: true, imports: [FormsModule, TouristTaxRules],
  templateUrl: './tourist-tax-tab.html', styleUrl: '../../shared/accounting-settings.scss'
})
export class TouristTaxTab extends AccountingSettingsBase {}

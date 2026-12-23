import { Component } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AccountingSettingsBase } from '../../shared/accounting-settings.base';

@Component({
  selector: 'app-calculator-tab', standalone: true, imports: [FormsModule, DecimalPipe],
  templateUrl: './calculator-tab.html', styleUrl: '../../shared/accounting-settings.scss'
})
export class TaxCalculatorTab extends AccountingSettingsBase {}

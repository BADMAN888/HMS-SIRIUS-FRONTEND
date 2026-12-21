import { Component } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AccountingSettingsBase } from '../../accounting-settings.base';

@Component({
  selector: 'app-calculator-tab', standalone: true, imports: [FormsModule, DecimalPipe],
  templateUrl: './calculator-tab.html', styleUrl: '../../accounting-settings.scss'
})
export class TaxCalculatorTab extends AccountingSettingsBase {}

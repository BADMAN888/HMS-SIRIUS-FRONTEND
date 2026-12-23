import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccountingSettingsBase } from '../../shared/accounting-settings.base';

@Component({
  selector: 'app-taxes-tab', standalone: true, imports: [FormsModule],
  templateUrl: './taxes-tab.html', styleUrl: '../../shared/accounting-settings.scss'
})
export class TaxesTab extends AccountingSettingsBase {}

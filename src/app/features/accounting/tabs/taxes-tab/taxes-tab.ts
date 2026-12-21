import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccountingSettingsBase } from '../../accounting-settings.base';

@Component({
  selector: 'app-taxes-tab', standalone: true, imports: [FormsModule],
  templateUrl: './taxes-tab.html', styleUrl: '../../accounting-settings.scss'
})
export class TaxesTab extends AccountingSettingsBase {}

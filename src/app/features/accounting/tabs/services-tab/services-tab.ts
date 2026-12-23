import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccountingSettingsBase } from '../../shared/accounting-settings.base';

@Component({
  selector: 'app-services-tab', standalone: true, imports: [FormsModule],
  templateUrl: './services-tab.html', styleUrl: '../../shared/accounting-settings.scss'
})
export class ServiceAccountingTab extends AccountingSettingsBase {}

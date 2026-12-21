import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccountingSettingsBase } from '../../accounting-settings.base';

@Component({
  selector: 'app-services-tab', standalone: true, imports: [FormsModule],
  templateUrl: './services-tab.html', styleUrl: '../../accounting-settings.scss'
})
export class ServiceAccountingTab extends AccountingSettingsBase {}

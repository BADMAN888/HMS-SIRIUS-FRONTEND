import { Component } from '@angular/core';
import { FinancialViewBase } from '../../financial-view.base';

@Component({
  selector: 'app-folios-tab', standalone: true, imports: [],
  templateUrl: './folios-tab.html', styleUrl: '../../financial-view.scss'
})
export class AccountingFoliosTab extends FinancialViewBase {}

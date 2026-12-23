import { Component } from '@angular/core';
import { FinancialViewBase } from '../../shared/financial-view.base';

@Component({
  selector: 'app-folios-tab', standalone: true, imports: [],
  templateUrl: './folios-tab.html', styleUrl: '../../shared/financial-view.scss'
})
export class AccountingFoliosTab extends FinancialViewBase {}

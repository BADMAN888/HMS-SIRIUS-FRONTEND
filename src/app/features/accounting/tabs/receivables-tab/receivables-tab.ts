import { Component } from '@angular/core';
import { FinancialViewBase } from '../../shared/financial-view.base';

@Component({
  selector: 'app-receivables-tab', standalone: true, imports: [],
  templateUrl: './receivables-tab.html', styleUrl: '../../shared/financial-view.scss'
})
export class AccountingReceivablesTab extends FinancialViewBase {}

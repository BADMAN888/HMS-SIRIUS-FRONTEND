import { Component } from '@angular/core';
import { FinancialViewBase } from '../../financial-view.base';

@Component({
  selector: 'app-receivables-tab', standalone: true, imports: [],
  templateUrl: './receivables-tab.html', styleUrl: '../../financial-view.scss'
})
export class AccountingReceivablesTab extends FinancialViewBase {}

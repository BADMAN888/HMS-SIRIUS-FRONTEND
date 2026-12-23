import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FinancialViewBase } from '../../shared/financial-view.base';

@Component({
  selector: 'app-payments-tab', standalone: true, imports: [FormsModule],
  templateUrl: './payments-tab.html', styleUrl: '../../shared/financial-view.scss'
})
export class AccountingPaymentsTab extends FinancialViewBase {}

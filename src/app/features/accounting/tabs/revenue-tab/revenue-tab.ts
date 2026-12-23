import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FinancialViewBase } from '../../shared/financial-view.base';

@Component({
  selector: 'app-revenue-tab', standalone: true, imports: [FormsModule],
  templateUrl: './revenue-tab.html', styleUrl: '../../shared/financial-view.scss'
})
export class AccountingRevenueTab extends FinancialViewBase {}

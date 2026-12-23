import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinancialViewBase } from '../../shared/financial-view.base';

@Component({
  selector: 'app-reports-tab', standalone: true, imports: [RouterLink],
  templateUrl: './reports-tab.html', styleUrl: '../../shared/financial-view.scss'
})
export class AccountingReportsTab extends FinancialViewBase {}

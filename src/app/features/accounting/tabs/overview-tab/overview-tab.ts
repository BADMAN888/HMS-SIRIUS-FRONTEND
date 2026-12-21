import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FinancialViewBase } from '../../financial-view.base';

@Component({
  selector: 'app-overview-tab', standalone: true, imports: [RouterLink],
  templateUrl: './overview-tab.html', styleUrl: '../../financial-view.scss'
})
export class AccountingOverviewTab extends FinancialViewBase {}

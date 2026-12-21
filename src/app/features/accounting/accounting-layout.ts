import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { HotelContextService } from '../../core/services/hotel-context.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';

@Component({ selector: 'app-accounting-layout', standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, MatIconModule],
  templateUrl: './accounting-layout.html', styleUrl: './accounting-layout.scss' })
export class AccountingLayout implements OnInit {
  private readonly context = inject(HotelContextService);
  readonly hotel = this.context.selectedHotel;
  readonly error = signal('');
  readonly links = [
    { path: 'overview', label: 'Огляд', icon: 'dashboard' },
    { path: 'legal-entities', label: 'Юридичні особи', icon: 'business' },
    { path: 'bank-accounts', label: 'Банківські рахунки', icon: 'account_balance' },
    { path: 'chart-of-accounts', label: 'План рахунків', icon: 'account_tree' },
    { path: 'journal', label: 'Проводки', icon: 'menu_book' },
    { path: 'trial-balance', label: 'Обороти', icon: 'balance' },
    { path: 'taxes', label: 'Податки', icon: 'percent' },
    { path: 'tourist-tax', label: 'Туристичний збір', icon: 'receipt' },
    { path: 'services', label: 'Облік послуг', icon: 'category' },
    { path: 'folios', label: 'Рахунки гостей', icon: 'hotel' },
    { path: 'documents', label: 'Документи', icon: 'description' },
    { path: 'tax-invoices', label: 'Податкові накладні', icon: 'request_quote' },
    { path: 'payments', label: 'Оплати', icon: 'payments' },
    { path: 'cash', label: 'Каси та зміни', icon: 'point_of_sale' },
    { path: 'calculator', label: 'Калькулятор податків', icon: 'calculate' },
    { path: 'receivables', label: 'Заборгованість', icon: 'pending_actions' },
    { path: 'revenue', label: 'Дохід', icon: 'trending_up' },
    { path: 'reports', label: 'Звіти', icon: 'assessment' }
  ];
  ngOnInit(): void {
    this.context.loadHotels().subscribe({ error: e => this.error.set(apiErrorMessage(e, 'Не вдалося завантажити готелі.')) });
  }
}

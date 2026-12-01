import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FolioResponse } from '../../../../core/models/billing/folio-response.model';
import { PaymentMethod } from '../../../../core/models/enums/payment-method.enum';

@Component({
  selector: 'app-payment-history',
  standalone: true,
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './payment-history.html',
  styleUrl: './payment-history.scss'
})
export class PaymentHistory {
  @Input() folio: FolioResponse | null = null;

  paymentMethodLabel(method: PaymentMethod): string {
    switch (method) {
      case PaymentMethod.CASH: return 'Готівка';
      case PaymentMethod.CARD: return 'Банківська картка';
      case PaymentMethod.BANK_TRANSFER: return 'Безготівковий розрахунок';
      case PaymentMethod.BALANCE: return 'З балансу';
      default: return method;
    }
  }
}

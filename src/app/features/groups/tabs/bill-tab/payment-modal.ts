import { CurrencyPipe } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FolioResponse } from '../../../../core/models/billing/folio-response.model';
import { PaymentMethod } from '../../../../core/models/enums/payment-method.enum';

@Component({
  selector: 'app-payment-modal',
  standalone: true,
  imports: [FormsModule, CurrencyPipe],
  templateUrl: './payment-modal.html',
  styleUrl: './payment-modal.scss'
})
export class PaymentModal {
  @Input() folio: FolioResponse | null = null;
  @Input() saving = false;
  @Input() method = PaymentMethod.BANK_TRANSFER;
  @Input() amount: number | null = null;
  @Input() description = '';
  @Output() methodChange = new EventEmitter<PaymentMethod>();
  @Output() amountChange = new EventEmitter<number | null>();
  @Output() descriptionChange = new EventEmitter<string>();
  @Output() cancelled = new EventEmitter<void>();
  @Output() submitted = new EventEmitter<void>();

  readonly paymentMethods = [PaymentMethod.BANK_TRANSFER, PaymentMethod.CASH, PaymentMethod.CARD];

  paymentMethodLabel(method: PaymentMethod): string {
    switch (method) {
      case PaymentMethod.CASH: return 'Готівка';
      case PaymentMethod.CARD: return 'Банківська картка';
      case PaymentMethod.BANK_TRANSFER: return 'Безготівковий розрахунок';
      default: return method;
    }
  }
}

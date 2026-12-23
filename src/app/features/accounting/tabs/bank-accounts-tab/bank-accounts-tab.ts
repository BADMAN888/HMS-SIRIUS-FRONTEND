import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HotelContextService } from '../../../../core/services/hotel-context.service';
import { LegalEntityBankAccounts } from '../../../../shared/legal-entity-bank-accounts/legal-entity-bank-accounts';

@Component({
  selector: 'app-bank-accounts-tab', standalone: true, imports: [FormsModule, LegalEntityBankAccounts],
  templateUrl: './bank-accounts-tab.html', styleUrl: '../../shared/accounting-panel.scss'
})
export class BankAccountsTab {
  private readonly context = inject(HotelContextService);
  readonly entities = () => this.context.selectedHotel()?.legalEntities ?? [];
  readonly entityId = signal<number | null>(null);
}

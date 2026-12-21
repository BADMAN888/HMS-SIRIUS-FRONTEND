import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HotelContextService } from '../../core/services/hotel-context.service';
import { BankAccount, BankAccountRequest, LegalEntityBankAccountService } from '../../core/services/legal-entity-bank-account.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';

@Component({
  selector: 'app-bank-accounts-tab', standalone: true, imports: [FormsModule],
  templateUrl: './bank-accounts-tab.html', styleUrl: './bank-accounts-tab.scss'
})
export class BankAccountsTab {
  private readonly context = inject(HotelContextService);
  private readonly api = inject(LegalEntityBankAccountService);
  readonly entities = () => this.context.selectedHotel()?.legalEntities ?? [];
  readonly entityId = signal<number | null>(null);
  readonly accounts = signal<BankAccount[]>([]);
  readonly editing = signal<number | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  form: BankAccountRequest = this.empty();
  private readonly reload = signal(0);

  constructor() {
    effect(onCleanup => {
      const hotel = this.context.selectedHotel();
      const id = this.entityId();
      this.reload();
      if (!hotel?.legalEntities.some(e => e.id === id)) {
        this.accounts.set([]);
        if (id !== null) this.entityId.set(null);
        return;
      }
      this.accounts.set([]);
      this.busy.set(true);
      const sub = this.api.list(id!).subscribe({
        next: rows => { this.accounts.set(rows); this.busy.set(false); },
        error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося завантажити рахунки.')); }
      });
      onCleanup(() => sub.unsubscribe());
    });
  }
  private empty(): BankAccountRequest { return { iban: '', bankName: '', currency: 'UAH', active: true }; }
  selectEntity(id: number | null): void {
    this.entityId.set(id); this.newAccount(); this.error.set(''); this.notice.set('');
  }
  newAccount(): void { this.editing.set(null); this.form = this.empty(); }
  edit(a: BankAccount): void {
    this.editing.set(a.id);
    this.form = { iban: a.iban, bankName: a.bankName, currency: a.currency, active: a.active };
    this.error.set(''); this.notice.set('');
  }
  save(): void {
    const id = this.entityId();
    if (!id || this.busy()) return;
    const request = { ...this.form, iban: this.form.iban.replace(/\s/g, '').toUpperCase(), currency: this.form.currency.toUpperCase() };
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(request.iban) || !request.bankName.trim() || !/^[A-Z]{3}$/.test(request.currency)) {
      this.error.set('Перевірте IBAN, назву банку та валюту.'); return;
    }
    const accountId = this.editing();
    this.busy.set(true); this.error.set(''); this.notice.set('');
    (accountId ? this.api.update(id, accountId, request) : this.api.create(id, request)).subscribe({
      next: () => {
        this.busy.set(false);
        if (this.entityId() !== id) return;
        this.newAccount(); this.notice.set('Банківський рахунок збережено.'); this.reload.update(v => v + 1);
      },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося зберегти рахунок.')); }
    });
  }
}

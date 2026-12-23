import { Component, effect, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormDialog } from '../form-dialog/form-dialog';
import { FormsModule } from '@angular/forms';
import { BankAccount, BankAccountRequest, LegalEntityBankAccountService } from '../../core/services/legal-entity-bank-account.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';

@Component({
  selector: 'app-legal-entity-bank-accounts', standalone: true, imports: [FormsModule, NgTemplateOutlet, FormDialog],
  templateUrl: './legal-entity-bank-accounts.html', styleUrl: './legal-entity-bank-accounts.scss'
})
export class LegalEntityBankAccounts {
  readonly entityId = input<number | null>(null);
  readonly modal = input(false);
  readonly dialogOpen = signal(false);
  readonly creating = signal(false);
  private readonly api = inject(LegalEntityBankAccountService);
  readonly accounts = signal<BankAccount[]>([]);
  readonly editing = signal<number | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  private readonly reload = signal(0);
  form: BankAccountRequest = this.empty();

  constructor() {
    effect(onCleanup => {
      const id = this.entityId(); this.reload();
      this.accounts.set([]); this.error.set(''); this.notice.set(''); this.editing.set(null); this.form = this.empty(); this.dialogOpen.set(false); this.creating.set(false);
      if (!id) { this.busy.set(false); return; }
      this.busy.set(true);
      const sub = this.api.list(id).subscribe({
        next: rows => { this.accounts.set(rows); this.busy.set(false); },
        error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося завантажити рахунки.')); }
      });
      onCleanup(() => sub.unsubscribe());
    });
  }
  private empty(): BankAccountRequest { return { iban: '', bankName: '', currency: 'UAH', active: true }; }
  newAccount(): void { this.editing.set(null); this.form = this.empty(); this.error.set(''); if (this.modal()) this.creating.set(true); }
  closeForm(): void { this.creating.set(false); this.dialogOpen.set(false); this.error.set(''); }
  edit(a: BankAccount): void {
    this.creating.set(false); this.editing.set(a.id);
    this.form = { iban: a.iban, bankName: a.bankName, currency: a.currency, active: a.active, swift: a.swift, accountName: a.accountName, primary: a.primary };
    this.error.set(''); this.notice.set('');
    if (this.modal()) this.dialogOpen.set(true);
  }
  save(): void {
    const id = this.entityId();
    if (!id || this.busy()) return;
    const request = { ...this.form, iban: this.form.iban.replace(/\s/g, '').toUpperCase(), currency: this.form.currency.trim().toUpperCase() };
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(request.iban) || !request.bankName.trim() || !/^[A-Z]{3}$/.test(request.currency)) {
      this.error.set('Перевірте IBAN, назву банку та валюту.'); return;
    }
    const accountId = this.editing();
    this.busy.set(true); this.error.set(''); this.notice.set('');
    (accountId ? this.api.update(id, accountId, request) : this.api.create(id, request)).subscribe({
      next: () => {
        this.busy.set(false);
        if (this.entityId() !== id) return;
        this.dialogOpen.set(false); this.creating.set(false); this.editing.set(null); this.form = this.empty(); this.reload.update(v => v + 1);
      },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося зберегти рахунок.')); }
    });
  }
}

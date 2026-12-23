import { Component, effect, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of, switchMap, map, Observable } from 'rxjs';
import { FacilityResponse } from '../../core/models/billing/facility-response.model';
import { FolioResponse } from '../../core/models/billing/folio-response.model';
import { PaymentMethod } from '../../core/models/enums/payment-method.enum';
import { AccrualService } from '../../core/services/accrual.service';
import { FacilityService } from '../../core/services/facility.service';
import { FolioService } from '../../core/services/folio.service';
import { PaymentService } from '../../core/services/payment.service';
import { CompanyAccount } from '../../core/services/company-finance.service';
import { CompanyPageBase } from './company-page.base';
import { CompanyNavigation } from './company-navigation';

@Component({
  selector: 'app-company-accrual', standalone: true,
  imports: [FormsModule, CurrencyPipe, DatePipe, CompanyNavigation],
  styleUrl: './company-page.scss', templateUrl: './company-accrual.html'
})
export class CompanyAccrual extends CompanyPageBase {
  private readonly folios = inject(FolioService);
  private readonly charges = inject(AccrualService);
  private readonly facilitiesApi = inject(FacilityService);
  private readonly payments = inject(PaymentService);
  private readonly reload = signal(0);
  readonly folio = signal<FolioResponse | null>(null);
  readonly accounts = signal<CompanyAccount[]>([]);
  readonly selectedAccount = signal<number | null>(null);
  hasOpen(): boolean { return this.accounts().some(a => a.status === 'OPEN'); }
  readonly facilities = signal<FacilityResponse[]>([]);
  readonly methods = [PaymentMethod.CASH, PaymentMethod.CARD, PaymentMethod.BANK_TRANSFER];
  facilityId: number | null = null;
  date = new Date().toLocaleDateString('sv-SE');
  quantity = 1;
  amount = 0;
  method = PaymentMethod.BANK_TRANSFER;
  cancelId: number | null = null;
  refundId: number | null = null;
  refundAmount = 0;
  reason = '';
  private operationKey: string | null = null;
  private operationFingerprint = "";
  private keyFor(value: unknown): string {
    const fingerprint = JSON.stringify(value);
    if (!this.operationKey || fingerprint !== this.operationFingerprint) {
      this.operationKey = crypto.randomUUID(); this.operationFingerprint = fingerprint;
    }
    return this.operationKey;
  }
  constructor() {
    super();
    effect(onCleanup => {
      const c = this.company(), h = this.hotelId(); this.reload();
      this.folio.set(null); this.accounts.set([]); this.facilities.set([]);
      if (!c || !h) return;
      const sub = forkJoin({ accounts: this.finance.accounts(c.id,h), facilities: this.facilitiesApi.getActiveByHotelId(h) }).subscribe({
        next: data => {
          this.accounts.set(data.accounts); this.facilities.set(data.facilities);
          const selected = this.selectedAccount();
          if (!data.accounts.some(a => a.id === selected))
            this.selectedAccount.set(data.accounts.find(a => a.status === 'OPEN')?.id ?? data.accounts[0]?.id ?? null);
        }, error: e => this.fail(e)
      });
      onCleanup(() => sub.unsubscribe());
    });
    effect(onCleanup => {
      const id = this.selectedAccount(); this.reload(); this.folio.set(null);
      if (!id || !this.accounts().some(a => a.id === id)) return;
      const sub = this.folios.getById(id).subscribe({ next: f => this.folio.set(f), error: e => this.fail(e) });
      onCleanup(() => sub.unsubscribe());
    });
  }
  close(): void {
    const f = this.folio(); if (!f || !this.begin()) return;
    this.folios.close(f.id).subscribe({ next: () => this.done('Рахунок закрито.'), error: e => this.fail(e) });
  }
  private done(message: string): void {
    this.busy.set(false); this.operationKey = null; this.notice.set(message); this.reload.update(n => n + 1);
  }
  private begin(): boolean {
    if (this.busy()) return false;
    this.busy.set(true); this.error.set(''); this.notice.set(''); return true;
  }
  open(): void {
    const c = this.company(), h = this.hotelId(); if (!c || !h || !this.begin()) return;
    this.finance.open(c.id,h).subscribe({ next: id => { this.selectedAccount.set(id); this.done('Рахунок відкрито.'); }, error: e => this.fail(e) });
  }
  addCharge(): void {
    const f = this.folio(); if (!f || !this.facilityId || this.quantity <= 0 || !this.date || !this.begin()) return;
    this.operationKey = this.keyFor(["charge", f.id, this.facilityId, this.date, this.quantity]);
    this.charges.create({ folioId: f.id, facilityId: this.facilityId, serviceDate: this.date,
      quantity: this.quantity, idempotencyKey: this.operationKey }).subscribe({
      next: () => this.done('Нарахування додано.'), error: e => this.fail(e)
    });
  }
  pay(): void {
    const f = this.folio(); if (!f || this.amount <= 0 || !this.begin()) return;
    this.operationKey = this.keyFor(["payment", f.id, this.method, this.amount]);
    this.payments.create({ folioId: f.id, method: this.method, amount: this.amount, idempotencyKey: this.operationKey }).subscribe({
      next: () => { this.amount = 0; this.done('Оплату збережено.'); }, error: e => this.fail(e)
    });
  }
  cancelCharge(id: number): void {
    if (this.cancelId !== id) { this.cancelId = id; return; }
    if (!this.begin()) return;
    this.charges.cancel(id).subscribe({ next: () => { this.cancelId = null; this.done('Нарахування анульовано.'); }, error: e => this.fail(e) });
  }
  refund(): void {
    if (!this.refundId || this.refundAmount <= 0 || !this.reason.trim() || !this.begin()) return;
    this.operationKey = this.keyFor(["refund", this.refundId, this.refundAmount, this.reason]);
    this.payments.refund(this.refundId, { amount: this.refundAmount, reason: this.reason, idempotencyKey: this.operationKey }).subscribe({
      next: () => { this.refundId = null; this.reason = ''; this.refundAmount = 0; this.done('Повернення збережено.'); },
      error: e => this.fail(e)
    });
  }
}

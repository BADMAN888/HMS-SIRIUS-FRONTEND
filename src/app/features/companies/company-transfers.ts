import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, effect, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { CompanyCharge, CompanySettings, CompanyTransfer } from '../../core/services/company-finance.service';
import { CompanyPageBase } from './company-page.base';
import { CompanyNavigation } from './company-navigation';

@Component({
  selector: 'app-company-transfers', standalone: true,
  imports: [FormsModule, CurrencyPipe, DatePipe, RouterLink, CompanyNavigation, MatIconModule],
  styleUrl: './company-page.scss', templateUrl: './company-transfers.html'
})
export class CompanyTransfers extends CompanyPageBase {
  readonly settings = signal<CompanySettings | null>(null);
  readonly charges = signal<CompanyCharge[]>([]);
  readonly transfers = signal<CompanyTransfer[]>([]);
  readonly selected = signal<Set<number>>(new Set());
  readonly page = signal(0);
  readonly pages = signal(0);
  readonly loading = signal(false);
  readonly query = signal('');
  readonly filter = signal<'all' | 'company' | 'other'>('all');
  private readonly reload = signal(0);
  readonly providers = () => this.context.selectedHotel()?.legalEntities.filter(e => e.active) ?? [];
  providerId: number | null = null;
  limit = 0;
  automatic = false;
  prepaymentRequired = false;
  prepaymentPercentage = 0;
  invoiceAllowed = true;
  paymentTermDays = 0;
  paymentMethod: string | null = null;
  readonly methods = ['CASH', 'CARD', 'BANK_TRANSFER', 'BALANCE'];

  isCompany(a: CompanyCharge): boolean {
    const id = this.settings()?.folioId;
    return id != null && a.folioId === id;
  }
  readonly filtered = computed(() => {
    const query = this.query().trim().toLocaleLowerCase();
    const filter = this.filter();
    return this.charges().filter(a => {
      const onCompany = this.isCompany(a);
      return (filter === 'all' || (filter === 'company') === onCompany) &&
        (!query || (a.name + ' ' + a.reservationId).toLocaleLowerCase().includes(query));
    });
  });
  readonly groups = computed(() => {
    const groups = new Map<number, CompanyCharge[]>();
    for (const charge of this.filtered()) {
      const rows = groups.get(charge.reservationId) ?? [];
      rows.push(charge); groups.set(charge.reservationId, rows);
    }
    return Array.from(groups, ([reservationId, items]) => ({ reservationId, items }));
  });
  readonly selectedTotal = computed(() => this.charges().reduce((sum, a) => sum + (this.selected().has(a.id) ? Number(a.amount) : 0), 0));
  readonly canReturn = computed(() => this.charges().some(a => this.selected().has(a.id) && this.isCompany(a)));
  readonly canTransfer = computed(() => this.charges().some(a => this.selected().has(a.id) && !this.isCompany(a)));

  constructor() {
    super();
    effect(onCleanup => {
      const c = this.company(), h = this.hotelId(), p = this.page(); this.reload();
      this.charges.set([]); this.transfers.set([]); this.selected.set(new Set()); this.settings.set(null);
      this.loading.set(false);
      if (!c || !h) return;
      this.loading.set(true);
      const sub = forkJoin({ settings: this.finance.settings(c.id,h), charges: this.finance.charges(c.id,h,p),
        transfers: this.finance.transfers(c.id,h) }).subscribe({
        next: data => {
          this.settings.set(data.settings); this.charges.set(data.charges.content); this.pages.set(data.charges.totalPages);
          this.transfers.set(data.transfers); this.providerId = data.settings.providerId;
          this.limit = data.settings.creditLimit; this.automatic = data.settings.autoTransfer;
          this.prepaymentRequired = data.settings.prepaymentRequired; this.prepaymentPercentage = data.settings.prepaymentPercentage;
          this.invoiceAllowed = data.settings.invoiceAllowed; this.paymentTermDays = data.settings.paymentTermDays;
          this.paymentMethod = data.settings.paymentMethod; this.loading.set(false);
        }, error: e => { this.loading.set(false); this.fail(e); }
      });
      onCleanup(() => sub.unsubscribe());
    });
  }
  previous(): void { this.page.update(p => Math.max(0,p-1)); }
  next(): void { this.page.update(p => p+1); }
  toggle(id: number): void { this.toggleGroup([{ id }]); }
  toggleGroup(rows: { id: number }[]): void {
    this.selected.update(old => {
      const next = new Set(old), remove = rows.every(a => next.has(a.id));
      for (const a of rows) { if (remove) next.delete(a.id); else next.add(a.id); }
      return next;
    });
  }
  groupSelected(rows: CompanyCharge[]): boolean { return rows.length > 0 && rows.every(a => this.selected().has(a.id)); }
  scenario(kind: 'all' | 'other' | 'company'): void {
    this.selected.set(new Set(this.filtered().filter(a => kind === 'all' || (kind === 'company') === this.isCompany(a)).map(a => a.id)));
  }
  clear(): void { this.selected.set(new Set()); }
  save(): void {
    const c = this.company(), h = this.hotelId();
    if (!c || !h || !this.providerId || this.limit < 0 || this.busy()) return;
    this.busy.set(true); this.error.set('');
    this.finance.save(c.id,h,{ providerId: this.providerId, creditLimit: this.limit, autoTransfer: this.automatic, prepaymentRequired: this.prepaymentRequired, prepaymentPercentage: this.prepaymentPercentage, invoiceAllowed: this.invoiceAllowed, paymentTermDays: this.paymentTermDays, paymentMethod: this.paymentMethod }).subscribe({
      next: () => { this.busy.set(false); this.notice.set('Налаштування збережено.'); this.reload.update(n => n+1); },
      error: e => this.fail(e)
    });
  }
  transfer(returning: boolean): void {
    const c = this.company(), h = this.hotelId();
    const ids = this.charges().filter(a => this.selected().has(a.id) && this.isCompany(a) === returning).map(a => a.id);
    if (!c || !h || !ids.length || this.busy()) return;
    this.busy.set(true); this.error.set('');
    this.finance.transfer(c.id,h,ids,returning).subscribe({
      next: () => { this.busy.set(false); this.notice.set('Операцію виконано.'); this.reload.update(n => n+1); },
      error: e => this.fail(e)
    });
  }
}

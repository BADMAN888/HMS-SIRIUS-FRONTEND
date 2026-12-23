import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { HotelContextService } from '../../../../core/services/hotel-context.service';
import { FolioService } from '../../../../core/services/folio.service';
import { FolioResponse } from '../../../../core/models/billing/folio-response.model';
import { FolioDocument, FolioDocumentService } from '../../../../core/services/folio-document.service';
import { BankAccount, LegalEntityBankAccountService } from '../../../../core/services/legal-entity-bank-account.service';
import { ReportDocumentFormat } from '../../../../core/services/report-document.service';
import { apiErrorMessage } from '../../../../core/utils/api-error-message';
import { LedgerService } from '../../../../core/services/ledger.service';

@Component({
  selector: 'app-folio-documents-tab', standalone: true, imports: [FormsModule],
  templateUrl: './folio-documents-tab.html', styleUrl: '../../shared/accounting-panel.scss'
})
export class FolioDocumentsTab {
  private readonly context = inject(HotelContextService);
  private readonly api = inject(FolioDocumentService);
  private readonly foliosApi = inject(FolioService);
  private readonly banks = inject(LegalEntityBankAccountService);
  private readonly ledger = inject(LedgerService);
  readonly documents = signal<FolioDocument[]>([]);
  readonly folios = signal<FolioResponse[]>([]);
  readonly accounts = signal<BankAccount[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly voidId = signal<number | null>(null);
  readonly reload = signal(0);
  folioId: number | null = null;
  bankAccountId: number | null = null;
  buyerName = '';
  buyerIdentifier = '';
  reason = '';
  format: ReportDocumentFormat = 'PDF';

  constructor() {
    effect(onCleanup => {
      const hotelId = this.context.selectedHotelId();
      this.reload();
      this.documents.set([]); this.folios.set([]); this.accounts.set([]);
      this.folioId = null; this.bankAccountId = null; this.voidId.set(null);
      this.error.set('');
      if (!hotelId) return;
      this.busy.set(true);
      const sub = forkJoin({ documents: this.api.list(hotelId), folios: this.foliosApi.getByHotelId(hotelId) }).subscribe({
        next: data => { this.documents.set(data.documents); this.folios.set(data.folios); this.busy.set(false); },
        error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося завантажити документи.')); }
      });
      onCleanup(() => { sub.unsubscribe(); this.bankRequest?.unsubscribe(); });
    });
  }
  private bankRequest?: { unsubscribe(): void };
  selectFolio(id: number | null): void {
    this.folioId = id; this.bankAccountId = null; this.accounts.set([]);
    this.bankRequest?.unsubscribe();
    const seller = this.folios().find(f => f.id === id)?.serviceProviderId;
    if (!seller) return;
    this.bankRequest = this.banks.list(seller).subscribe({
      next: rows => this.accounts.set(rows.filter(a => a.active)),
      error: e => this.error.set(apiErrorMessage(e, 'Не вдалося завантажити банківські рахунки.'))
    });
  }
  availableFolios(): FolioResponse[] {
    const issued = new Set(this.documents().filter(d => d.status === 'ISSUED').map(d => d.folioId));
    return this.folios().filter(f => f.serviceProviderId && !issued.has(f.id) && f.totalAmount > 0);
  }
  issue(): void {
    if (!this.folioId || !this.buyerName.trim() || this.busy()) return;
    this.busy.set(true); this.error.set(''); this.notice.set('');
    this.api.issue({ folioId: this.folioId, buyerName: this.buyerName.trim(),
      buyerIdentifier: this.buyerIdentifier.trim() || null, bankAccountId: this.bankAccountId }).subscribe({
      next: () => {
        this.busy.set(false); this.buyerName = ''; this.buyerIdentifier = '';
        this.notice.set('Виписку випущено.'); this.reload.update(n => n + 1);
      },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося випустити виписку.')); }
    });
  }
  voidDocument(): void {
    const id = this.voidId();
    if (!id || !this.reason.trim() || this.busy()) return;
    this.busy.set(true); this.error.set(''); this.notice.set('');
    this.api.void(id, this.reason).subscribe({
      next: () => { this.busy.set(false); this.reason = ''; this.notice.set('Виписку анульовано.'); this.reload.update(n => n + 1); },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося анулювати виписку.')); }
    });
  }
  post(id:number):void {
    if(this.busy())return;
    this.busy.set(true);this.error.set('');this.notice.set('');
    this.ledger.postDocument(id).subscribe({
      next:()=>{this.busy.set(false);this.notice.set('Виписку проведено.');this.reload.update(n=>n+1);},
      error:e=>{this.busy.set(false);this.error.set(apiErrorMessage(e,'Не вдалося провести виписку.'));}
    });
  }
  download(id: number): void {
    const format = this.format;
    this.error.set('');
    this.api.file(id, format).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url; link.download = `folio-document-${id}.${format.toLowerCase()}`; link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: e => this.error.set(apiErrorMessage(e, 'Не вдалося завантажити виписку.'))
    });
  }
}

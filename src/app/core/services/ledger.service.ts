import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
export interface LedgerAccount { id: number; legalEntityId: number; code: string; name: string; active: boolean }
export interface LedgerSettings {
  legalEntityId: number; receivableAccountId: number; revenueAccountId: number;
  taxAccountId: number | null; automaticPosting: boolean; closedThrough: string | null;
  automaticPayments:boolean; cashAccountId:number|null; cardAccountId:number|null;
  bankAccountId:number|null; balanceAccountId:number|null; advanceAccountId:number|null;
}
export interface JournalLine { accountId: number; accountCode: string; debit: number; credit: number }
export interface JournalEntry {
  id: number; hotelId: number; legalEntityId: number; entryDate: string; description: string;
  documentId: number | null; paymentId:number|null; reversalOfId: number | null; lines: JournalLine[];
}
export interface JournalRequest {
  legalEntityId: number; entryDate: string; description: string;
  lines: { accountId: number; debit: number; credit: number }[];
}
export interface LedgerBalance { accountId: number; code: string; name: string; debit: number; credit: number }
@Injectable({ providedIn: 'root' })
export class LedgerService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api/accounting`;
  private entity(h: number, e: number) { return `${this.base}/hotels/${h}/entities/${e}`; }
  accounts(h: number, e: number) { return this.http.get<LedgerAccount[]>(`${this.entity(h,e)}/accounts`); }
  saveAccount(h: number, e: number, id: number | null, data: Omit<LedgerAccount, 'id' | 'legalEntityId'>) {
    const url = `${this.entity(h,e)}/accounts`;
    return id ? this.http.put<LedgerAccount>(`${url}/${id}`, data) : this.http.post<LedgerAccount>(url, data);
  }
  settings(h: number, e: number) { return this.http.get<LedgerSettings | null>(`${this.entity(h,e)}/settings`); }
  saveSettings(h: number, e: number, data: Omit<LedgerSettings, 'legalEntityId'>) {
    return this.http.put<LedgerSettings>(`${this.entity(h,e)}/settings`, data);
  }
  journal(h: number) { return this.http.get<JournalEntry[]>(`${this.base}/hotels/${h}/journal`); }
  post(h: number, data: JournalRequest) { return this.http.post<JournalEntry>(`${this.base}/hotels/${h}/journal`, data); }
  reverse(id: number, reason: string) { return this.http.post<JournalEntry>(`${this.base}/journal/${id}/reverse`, { reason }); }
  postDocument(id: number) { return this.http.post<JournalEntry>(`${this.base}/documents/${id}/post`, {}); }
  balance(h: number, e: number, from: string, to: string) {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.http.get<LedgerBalance[]>(`${this.entity(h,e)}/balance`, { params });
  }
}

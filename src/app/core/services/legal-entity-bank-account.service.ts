import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface BankAccountRequest {
  iban: string;
  bankName: string;
  currency: string;
  active: boolean;
  swift?: string | null; accountName?: string | null; primary?: boolean;
}
export interface BankAccount extends BankAccountRequest {
  id: number;
  legalEntityId: number;
}
@Injectable({ providedIn: 'root' })
export class LegalEntityBankAccountService {
  private readonly http = inject(HttpClient);
  private url(id: number): string { return `${environment.apiUrl}/api/legal-entities/${id}/bank-accounts`; }
  list(id: number) { return this.http.get<BankAccount[]>(this.url(id)); }
  create(id: number, request: BankAccountRequest) { return this.http.post<BankAccount>(this.url(id), request); }
  update(id: number, accountId: number, request: BankAccountRequest) {
    return this.http.put<BankAccount>(`${this.url(id)}/${accountId}`, request);
  }
}

import { CompanyCard } from './company-directory.service';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface CompanySettings {
  hotelId: number; creditLimit: number; autoTransfer: boolean; providerId: number | null;
  folioId: number | null; balance: number; availableCredit: number;
  prepaymentRequired: boolean; prepaymentPercentage: number; invoiceAllowed: boolean; paymentTermDays: number; paymentMethod: string | null;
}
export interface CompanyBooking {
  id: number; confirmationNumber: string; hotelId: number; checkIn: string; checkOut: string;
  status: string; groupId: number | null; groupName: string | null;
}
export interface CompanyGroup { id: number; reference: string; name: string; checkIn: string; checkOut: string }
export interface CompanyCharge { id: number; reservationId: number; folioId: number | null; name: string; serviceDate: string; amount: number }
export interface CompanyAccount { id: number; status: string; total: number; paid: number; balance: number; createdAt: string }
export interface CompanyChange { id: number; userName: string; field: string; oldValue: string | null; newValue: string | null; changedAt: string }
export interface CompanyTransfer {
  id: number; accrualId: number; reservationId: number | null; fromFolioId: number | null;
  toFolioId: number | null; transferredAt: string; automatic: boolean; returned: boolean;
}
export interface CompanyPage<T> { content: T[]; totalPages: number; totalElements: number; number: number }

@Injectable({ providedIn: 'root' })
export class CompanyFinanceService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api/companies`;
  private url(c: number, h: number): string { return `${this.base}/${c}/hotels/${h}`; }
  card(c: number, data: CompanyCard) { return this.http.patch<import('../models/company-response.model').CompanyResponse>(`${this.base}/${c}/card`, data); }
  activate(c: number) { return this.http.patch<import('../models/company-response.model').CompanyResponse>(`${this.base}/${c}/activate`, null); }
  settings(c: number, h: number) { return this.http.get<CompanySettings>(`${this.url(c,h)}/settings`); }
  save(c: number, h: number, data: { creditLimit: number; autoTransfer: boolean; providerId: number; prepaymentRequired: boolean; prepaymentPercentage: number; invoiceAllowed: boolean; paymentTermDays: number; paymentMethod: string | null }) {
    return this.http.put<CompanySettings>(`${this.url(c,h)}/settings`, data);
  }
  open(c: number, h: number) { return this.http.post<number>(`${this.url(c,h)}/folio`, null); }
  accounts(c: number, h: number) { return this.http.get<CompanyAccount[]>(`${this.url(c,h)}/folios`); }
  bookings(c: number, h: number, page: number) { return this.http.get<CompanyPage<CompanyBooking>>(`${this.url(c,h)}/bookings`, { params: { page, size: 50 } }); }
  groups(c: number, h: number) { return this.http.get<CompanyGroup[]>(`${this.url(c,h)}/groups`); }
  charges(c: number, h: number, page: number) { return this.http.get<CompanyPage<CompanyCharge>>(`${this.url(c,h)}/charges`, { params: { page, size: 50 } }); }
  history(c: number, h: number) { return this.http.get<CompanyChange[]>(`${this.url(c,h)}/history`); }
  transfers(c: number, h: number) { return this.http.get<CompanyTransfer[]>(`${this.url(c,h)}/transfers`); }
  transfer(c: number, h: number, accrualIds: number[], returning: boolean) {
    return this.http.post<void>(`${this.url(c,h)}/transfers${returning ? '/return' : ''}`, { accrualIds });
  }
}

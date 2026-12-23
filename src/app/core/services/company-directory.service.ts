import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export type CompanyType = 'CORPORATE' | 'TRAVEL_AGENCY' | 'TOUR_OPERATOR' | 'PARTNER' | 'OTHER';
export interface CompanyContact {
  id: number; profileId: number; hotelId: number | null; firstName: string; lastName: string;
  position: string | null; phone: string | null; email: string | null; primaryContact: boolean; active: boolean;
}
export interface ContactRequest {
  profileId: number | null; firstName: string; lastName: string; position: string;
  phone: string | null; email: string | null; primaryContact: boolean; active: boolean;
}
export interface CompanyCard {
  note: string | null; name: string | null; companyType: CompanyType; website: string | null; defaultLanguage: string | null;
}
@Injectable({ providedIn: 'root' })
export class CompanyDirectoryService {
  private readonly http = inject(HttpClient);
  private url(id: number) { return `${environment.apiUrl}/api/companies/${id}/directory`; }
  contacts(id: number) { return this.http.get<CompanyContact[]>(this.url(id) + '/contacts'); }
  saveContact(id: number, hotelId: number, contactId: number | null, data: ContactRequest) {
    const url = this.url(id) + '/contacts' + (contactId ? '/' + contactId : '');
    return contactId ? this.http.put<CompanyContact>(url, data, { params: { hotelId } })
      : this.http.post<CompanyContact>(url, data, { params: { hotelId } });
  }

}

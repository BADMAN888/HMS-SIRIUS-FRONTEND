import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { ReportDocumentFormat } from './report-document.service';

export interface FolioDocument {
  id: number; hotelId: number; folioId: number; sellerName: string; sellerEdrpou: string;
  bankDetails: string | null; buyerName: string; buyerIdentifier: string | null; issuedAt: string;
  status: 'ISSUED' | 'VOID'; voidReason: string | null; totalAmount: number; netAmount: number; taxAmount: number;
  posted:boolean;
}
export interface FolioDocumentRequest {
  folioId: number; buyerName: string; buyerIdentifier: string | null; bankAccountId: number | null;
}
@Injectable({ providedIn: 'root' })
export class FolioDocumentService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/folio-documents`;
  list(hotelId: number) { return this.http.get<FolioDocument[]>(`${this.url}/hotel/${hotelId}`); }
  issue(request: FolioDocumentRequest) { return this.http.post<FolioDocument>(this.url, request); }
  void(id: number, reason: string) { return this.http.post<FolioDocument>(`${this.url}/${id}/void`, { reason }); }
  file(id: number, format: ReportDocumentFormat) {
    return this.http.get(`${this.url}/${id}/file`, { params: { format }, responseType: 'blob' });
  }
}

import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { ReportDocumentFormat } from './report-document.service';
export interface VatLine { lineIndex:number; name:string; quantity:number; base:number; rate:number; vat:number }
export interface TaxCandidate { documentId:number; sellerName:string; buyerName:string; lines:VatLine[] }
export interface TaxDraft {
  id:number; documentId:number; number:string; eventDate:string; sellerVatId:string;
  buyerVatId:string|null; documentVoided:boolean;
}
export interface TaxDraftRequest {
  documentId:number; number:string; eventDate:string; sellerVatId:string; buyerVatId:string|null;
  codes:{lineIndex:number;code:string}[];
}
@Injectable({providedIn:'root'})
export class TaxInvoiceDraftService {
  private readonly http=inject(HttpClient);
  private readonly url=`${environment.apiUrl}/api/tax-invoice-drafts`;
  candidates(h:number){return this.http.get<TaxCandidate[]>(`${this.url}/hotel/${h}/candidates`);}
  list(h:number){return this.http.get<TaxDraft[]>(`${this.url}/hotel/${h}`);}
  create(r:TaxDraftRequest){return this.http.post<TaxDraft>(this.url,r);}
  file(id:number,format:ReportDocumentFormat){return this.http.get(`${this.url}/${id}/file`,{params:{format},responseType:'blob'});}
}

import { environment } from '../../../environments/environment';
import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PaymentRequest } from '../models/billing/payment-request.model';
import { PaymentResponse } from '../models/billing/payment-response.model';
import { PaymentRefundRequest } from '../models/billing/payment-refund-request.model';
import { fetchAllPages } from '../utils/fetch-all-pages';

@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api/payments`;

  create(request: PaymentRequest): Observable<PaymentResponse> {
    return this.http.post<PaymentResponse>(this.apiUrl, request);
  }

  getById(id: number): Observable<PaymentResponse> {
    return this.http.get<PaymentResponse>(`${this.apiUrl}/${id}`);
  }

  getAll(): Observable<PaymentResponse[]> {
    return fetchAllPages<PaymentResponse>(this.http, this.apiUrl);
  }

  getByFolioId(folioId: number): Observable<PaymentResponse[]> {
    return this.http.get<PaymentResponse[]>(
      `${this.apiUrl}/folio/${folioId}`
    );
  }

  refund(
    id: number,
    request: PaymentRefundRequest
  ): Observable<PaymentResponse> {
    return this.http.post<PaymentResponse>(
      `${this.apiUrl}/${id}/refund`,
      request
    );
  }
}

import { environment } from '../../../environments/environment';

import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { RateRequest } from '../models/billing/rate-request.model';
import { RateResponse } from '../models/billing/rate-response.model';
import { RateQuoteResponse } from '../models/billing/rate-quote.model';

@Injectable({
  providedIn: 'root'
})
export class RateService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api/rates`;

  create(request: RateRequest): Observable<RateResponse> {
    return this.http.post<RateResponse>(this.apiUrl, request);
  }

  getById(id: number): Observable<RateResponse> {
    return this.http.get<RateResponse>(`${this.apiUrl}/${id}`);
  }

  getAll(): Observable<RateResponse[]> {
    return this.http.get<RateResponse[]>(this.apiUrl);
  }

  getQuote(rateId: number, checkIn: string, checkOut: string, adults: number, children: number, taxStatus = 'RESIDENT'): Observable<RateQuoteResponse> {
    const params = { checkIn, checkOut, adults, children, taxStatus };
    return this.http.get<RateQuoteResponse>(`${this.apiUrl}/${rateId}/quote`, { params });
  }

  update(id: number, request: RateRequest): Observable<RateResponse> {
    return this.http.put<RateResponse>(`${this.apiUrl}/${id}`, request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}

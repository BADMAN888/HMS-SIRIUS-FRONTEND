import { environment } from '../../../environments/environment';
import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { TaxRateRequest, TaxRateResponse } from '../models/billing/tax-rate.model';

@Injectable({
  providedIn: 'root'
})
export class TaxRateService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api/tax-rates`;

  getByHotelId(hotelId: number): Observable<TaxRateResponse[]> {
    return this.http.get<TaxRateResponse[]>(`${this.apiUrl}/hotel/${hotelId}`);
  }

  getActiveByHotelId(hotelId: number): Observable<TaxRateResponse[]> {
    return this.http.get<TaxRateResponse[]>(`${this.apiUrl}/hotel/${hotelId}/active`);
  }

  create(request: TaxRateRequest): Observable<TaxRateResponse> {
    return this.http.post<TaxRateResponse>(this.apiUrl, request);
  }

  update(id: number, request: TaxRateRequest): Observable<TaxRateResponse> {
    return this.http.put<TaxRateResponse>(`${this.apiUrl}/${id}`, request);
  }

  activate(id: number): Observable<TaxRateResponse> {
    return this.http.patch<TaxRateResponse>(`${this.apiUrl}/${id}/activate`, null);
  }

  deactivate(id: number): Observable<TaxRateResponse> {
    return this.http.patch<TaxRateResponse>(`${this.apiUrl}/${id}/deactivate`, null);
  }
}

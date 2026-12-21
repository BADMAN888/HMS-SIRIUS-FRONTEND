import { environment } from '../../../environments/environment';
import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { AccrualRequest } from '../models/billing/accrual-request.model';
import { AccrualResponse } from '../models/billing/accrual-response.model';
import { PackageAccrualRequest } from '../models/billing/package-accrual-request.model';
import { fetchAllPages } from '../utils/fetch-all-pages';

@Injectable({
  providedIn: 'root'
})
export class AccrualService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api/accruals`;

  getAll(): Observable<AccrualResponse[]> {
    return fetchAllPages<AccrualResponse>(this.http, this.apiUrl);
  }

  getByHotelId(hotelId: number): Observable<AccrualResponse[]> {
    return fetchAllPages<AccrualResponse>(this.http, `${this.apiUrl}/hotel/${hotelId}`);
  }

  getById(id: number): Observable<AccrualResponse> {
    return this.http.get<AccrualResponse>(`${this.apiUrl}/${id}`);
  }

  getByFolioId(folioId: number): Observable<AccrualResponse[]> {
    return this.http.get<AccrualResponse[]>(
      `${this.apiUrl}/folio/${folioId}`
    );
  }

  getUnassignedByHotelId(hotelId: number): Observable<AccrualResponse[]> {
    return this.http.get<AccrualResponse[]>(
      `${this.apiUrl}/hotel/${hotelId}/unassigned`
    );
  }

  getUnassignedByReservationId(
    reservationId: number
  ): Observable<AccrualResponse[]> {
    return this.http.get<AccrualResponse[]>(
      `${this.apiUrl}/reservation/${reservationId}/unassigned`
    );
  }

  create(request: AccrualRequest): Observable<AccrualResponse> {
    return this.http.post<AccrualResponse>(this.apiUrl, {
      ...request,
      idempotencyKey: request.idempotencyKey ?? crypto.randomUUID()
    });
  }

  createPackage(request: PackageAccrualRequest): Observable<AccrualResponse[]> {
    return this.http.post<AccrualResponse[]>(`${this.apiUrl}/package`, {
      ...request,
      idempotencyKey: request.idempotencyKey ?? crypto.randomUUID()
    });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  cancel(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiUrl}/${id}/cancel`, {});
  }

  reactivate(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiUrl}/${id}/reactivate`, {});
  }
}

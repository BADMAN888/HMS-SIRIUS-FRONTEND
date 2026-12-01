import { environment } from '../../../environments/environment';
import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { FolioRequest } from '../models/billing/folio-request.model';
import { FolioResponse } from '../models/billing/folio-response.model';
import { FolioReopenRequest } from '../models/billing/folio-reopen-request.model';
import { FolioPartiesRequest } from '../models/billing/folio-parties-request.model';

export interface FolioConsolidateRequest {
  reservationId: number;
  folioIds: number[];
  accrualIds?: number[];
  targetFolioId?: number | null;
  recipientId?: number | null;
  payerId?: number | null;
  serviceProviderId?: number | null;
}

@Injectable({
  providedIn: 'root'
})
export class FolioService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api/folios`;

  create(request: FolioRequest): Observable<FolioResponse> {
    return this.http.post<FolioResponse>(this.apiUrl, request);
  }

  getById(id: number): Observable<FolioResponse> {
    return this.http.get<FolioResponse>(`${this.apiUrl}/${id}`);
  }

  getAll(): Observable<FolioResponse[]> {
    return this.http.get<FolioResponse[]>(this.apiUrl);
  }

  getByReservationId(reservationId: number): Observable<FolioResponse[]> {
    return this.http.get<FolioResponse[]>(
      `${this.apiUrl}/reservation/${reservationId}`
    );
  }

  getByHotelId(hotelId: number): Observable<FolioResponse[]> {
    return this.http.get<FolioResponse[]>(
      `${this.apiUrl}/hotel/${hotelId}`
    );
  }

  attachAccruals(
    folioId: number,
    accrualIds: number[]
  ): Observable<FolioResponse> {
    return this.http.put<FolioResponse>(
      `${this.apiUrl}/${folioId}/accruals`,
      accrualIds
    );
  }

  updateParties(id: number, request: FolioPartiesRequest): Observable<FolioResponse> {
    return this.http.patch<FolioResponse>(`${this.apiUrl}/${id}/parties`, request);
  }

  close(id: number): Observable<FolioResponse> {
    return this.http.patch<FolioResponse>(
      `${this.apiUrl}/${id}/close`,
      null
    );
  }

  reopen(
    id: number,
    request: FolioReopenRequest
  ): Observable<FolioResponse> {
    return this.http.patch<FolioResponse>(
      `${this.apiUrl}/${id}/reopen`,
      request
    );
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  consolidate(request: FolioConsolidateRequest): Observable<FolioResponse> {
    return this.http.post<FolioResponse>(`${this.apiUrl}/consolidate`, request);
  }
}

import { environment } from '../../../environments/environment';

import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  AdjustPriceListRequest,
  BulkPriceListItemsRequest,
  ClonePriceListRequest,
  PriceListItemRequest,
  PriceListItemResponse,
  PriceListRequest,
  PriceListResponse,
  RateCalendarResponse,
  RatePriceListRequest,
  RatePriceListResponse
} from '../models/billing/price-list.model';

@Injectable({
  providedIn: 'root'
})
export class PriceListService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api`;

  getAllByHotel(hotelId: number): Observable<PriceListResponse[]> {
    return this.http.get<PriceListResponse[]>(`${this.apiUrl}/price-lists/hotel/${hotelId}`);
  }

  getById(id: number): Observable<PriceListResponse> {
    return this.http.get<PriceListResponse>(`${this.apiUrl}/price-lists/${id}`);
  }

  create(request: PriceListRequest): Observable<PriceListResponse> {
    return this.http.post<PriceListResponse>(`${this.apiUrl}/price-lists`, request);
  }

  update(id: number, request: PriceListRequest): Observable<PriceListResponse> {
    return this.http.put<PriceListResponse>(`${this.apiUrl}/price-lists/${id}`, request);
  }

  deactivate(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/price-lists/${id}`);
  }

  clone(id: number, request: ClonePriceListRequest): Observable<PriceListResponse> {
    return this.http.post<PriceListResponse>(`${this.apiUrl}/price-lists/${id}/clone`, request);
  }

  adjustPrices(id: number, request: AdjustPriceListRequest): Observable<PriceListResponse> {
    return this.http.post<PriceListResponse>(`${this.apiUrl}/price-lists/${id}/adjust-prices`, request);
  }

  getCalendar(hotelId: number, from: string, to: string): Observable<RateCalendarResponse> {
    return this.http.get<RateCalendarResponse>(`${this.apiUrl}/price-lists/hotel/${hotelId}/calendar`, {
      params: { from, to }
    });
  }

  upsertItem(priceListId: number, request: PriceListItemRequest): Observable<PriceListItemResponse> {
    return this.http.put<PriceListItemResponse>(`${this.apiUrl}/price-lists/${priceListId}/items`, request);
  }

  bulkUpdateItems(priceListId: number, request: BulkPriceListItemsRequest): Observable<PriceListResponse> {
    return this.http.put<PriceListResponse>(`${this.apiUrl}/price-lists/${priceListId}/items/bulk`, request);
  }

  removeItem(priceListId: number, facilityId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/price-lists/${priceListId}/items/${facilityId}`);
  }

  getRateAssignments(rateId: number): Observable<RatePriceListResponse[]> {
    return this.http.get<RatePriceListResponse[]>(`${this.apiUrl}/rates/${rateId}/price-lists`);
  }

  assignToRate(rateId: number, request: RatePriceListRequest): Observable<RatePriceListResponse> {
    return this.http.post<RatePriceListResponse>(`${this.apiUrl}/rates/${rateId}/price-lists`, request);
  }

  removeRateAssignment(rateId: number, assignmentId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/rates/${rateId}/price-lists/${assignmentId}`);
  }
}

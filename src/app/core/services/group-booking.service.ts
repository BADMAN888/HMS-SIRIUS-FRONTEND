import { environment } from '../../../environments/environment';
import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  GroupAccrualItem,
  GroupAccrualTransferRequest,
  GroupBookingAddReservationsRequest,
  GroupBookingCreateRequest,
  GroupBookingDetails,
  GroupBookingPage,
  GroupBookingUpdateRequest,
  GroupFolioConsolidateRequest,
  GroupManager
} from '../models/reservation/group-booking.model';
import { FolioResponse } from '../models/billing/folio-response.model';
import { RoomResponse } from '../models/hotel/room-response.model';

@Injectable({ providedIn: 'root' })
export class GroupBookingService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api/group-bookings`;

  search(query: string, from: string, to: string, page: number, hotelId: number | null, ended = false): Observable<GroupBookingPage> {
    let params = new HttpParams().set('page', page).set('size', 20);
    if (query.trim()) params = params.set('query', query.trim());
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    if (hotelId !== null) params = params.set('hotelId', hotelId);
    params = params.set('ended', ended);
    return this.http.get<GroupBookingPage>(`${this.apiUrl}/search`, { params });
  }

  get(id: number): Observable<GroupBookingDetails> {
    return this.http.get<GroupBookingDetails>(`${this.apiUrl}/${id}`);
  }

  getManagers(hotelId?: number | null): Observable<GroupManager[]> {
    let params = new HttpParams();
    if (hotelId !== null && hotelId !== undefined) {
      params = params.set('hotelId', hotelId);
    }
    return this.http.get<GroupManager[]>(`${this.apiUrl}/managers`, { params });
  }

  getAvailableRooms(hotelId: number, categoryId: number, checkIn: string, checkOut: string): Observable<RoomResponse[]> {
    const params = new HttpParams()
      .set('hotelId', hotelId)
      .set('categoryId', categoryId)
      .set('checkIn', checkIn)
      .set('checkOut', checkOut);
    return this.http.get<RoomResponse[]>(`${this.apiUrl}/available-rooms`, { params });
  }

  create(request: GroupBookingCreateRequest): Observable<GroupBookingDetails> {
    return this.http.post<GroupBookingDetails>(this.apiUrl, request);
  }

  update(id: number, request: GroupBookingUpdateRequest): Observable<GroupBookingDetails> {
    return this.http.put<GroupBookingDetails>(`${this.apiUrl}/${id}`, request);
  }

  addReservations(groupId: number, request: GroupBookingAddReservationsRequest): Observable<GroupBookingDetails> {
    return this.http.post<GroupBookingDetails>(`${this.apiUrl}/${groupId}/reservations`, request);
  }

  cancel(id: number, reason?: string): Observable<GroupBookingDetails> {
    return this.http.post<GroupBookingDetails>(`${this.apiUrl}/${id}/cancel`, { reason: reason || 'Скасування групи' });
  }

  close(id: number): Observable<GroupBookingDetails> {
    return this.http.post<GroupBookingDetails>(`${this.apiUrl}/${id}/close`, {});
  }

  getGroupFolios(groupId: number): Observable<FolioResponse[]> {
    return this.http.get<FolioResponse[]>(`${this.apiUrl}/${groupId}/folios`);
  }

  createGroupFolio(groupId: number): Observable<FolioResponse> {
    return this.http.post<FolioResponse>(`${this.apiUrl}/${groupId}/folios`, {});
  }

  getGroupAccruals(groupId: number): Observable<GroupAccrualItem[]> {
    return this.http.get<GroupAccrualItem[]>(`${this.apiUrl}/${groupId}/accruals`);
  }

  transferAccruals(groupId: number, request: GroupAccrualTransferRequest): Observable<GroupBookingDetails> {
    return this.http.post<GroupBookingDetails>(`${this.apiUrl}/${groupId}/accrual-transfers`, request);
  }

  consolidateFolios(groupId: number, request: GroupFolioConsolidateRequest): Observable<FolioResponse> {
    return this.http.post<FolioResponse>(`${this.apiUrl}/${groupId}/folios/consolidate`, request);
  }

  getConfirmationDocument(groupId: number, format: 'PDF' | 'DOCX' | 'XLSX' = 'PDF'): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${groupId}/confirmation`, {
      params: { format },
      responseType: 'blob'
    });
  }

  getConfirmationPreview(groupId: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${groupId}/confirmation/preview`, { responseType: 'blob' });
  }

  getCancellationDocument(groupId: number, format: 'PDF' | 'DOCX' | 'XLSX' = 'PDF'): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${groupId}/cancellation`, {
      params: { format },
      responseType: 'blob'
    });
  }

  getCancellationPreview(groupId: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${groupId}/cancellation/preview`, { responseType: 'blob' });
  }
}

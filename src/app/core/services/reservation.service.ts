import { environment } from '../../../environments/environment';

import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ReservationRequest } from '../models/reservation/reservation-request.model';
import { ReservationStatus } from '../models/enums/reservation-status.enum';
import { ReservationCancellationReason } from '../models/enums/reservation-cancellation-reason.enum';
import { ReservationCheckInResponse } from '../models/reservation/reservation-check-in-response.model';
import { ReservationCheckOutResponse } from '../models/reservation/reservation-check-out-response.model';
import { ReservationCommentRequest } from '../models/reservation/reservation-comment-request.model';
import { ReservationCommentResponse } from '../models/reservation/reservation-comment-response.model';
import { ReservationResponse } from '../models/reservation/reservation-response.model';
import { ReservationIncludedBreakfastResponse } from '../models/reservation/reservation-included-breakfast-response.model';
import { ReservationIncludedBreakfastServedRequest } from '../models/reservation/reservation-included-breakfast-served-request.model';
import { ReservationHistoryResponse } from '../models/reservation/reservation-history-response.model';
import { fetchAllPages } from '../utils/fetch-all-pages';

@Injectable({
  providedIn: 'root'
})
export class ReservationService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api/reservations`;

  create(request: ReservationRequest): Observable<ReservationResponse> {
    return this.http.post<ReservationResponse>(this.apiUrl, request);
  }

  getAll(hotelId?: number): Observable<ReservationResponse[]> {
    const params = hotelId == null ? new HttpParams() : new HttpParams().set('hotelId', hotelId);
    return fetchAllPages<ReservationResponse>(this.http, this.apiUrl, params);
  }

  getById(id: number): Observable<ReservationResponse> {
    return this.http.get<ReservationResponse>(`${this.apiUrl}/${id}`);
  }

  getHistory(id: number): Observable<ReservationHistoryResponse[]> {
    return this.http.get<ReservationHistoryResponse[]>(`${this.apiUrl}/${id}/history`);
  }

  getRegistrationCard(id: number, format: 'PDF' | 'DOCX' | 'XLSX' = 'PDF'): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${id}/registration-card`, {
      params: { format },
      responseType: 'blob'
    });
  }

  getRegistrationCardPreview(id: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${id}/registration-card/preview`, { responseType: 'blob' });
  }

  getBookingConfirmation(id: number, format: 'PDF' | 'DOCX' | 'XLSX' = 'PDF'): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${id}/confirmation`, {
      params: { format },
      responseType: 'blob'
    });
  }

  getBookingConfirmationPreview(id: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${id}/confirmation/preview`, { responseType: 'blob' });
  }

  sendBookingConfirmation(id: number, email: string, subject: string): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/${id}/confirmation/email`, { email, subject });
  }

  getByStatus(status: ReservationStatus): Observable<ReservationResponse[]> {
    return fetchAllPages<ReservationResponse>(this.http, `${this.apiUrl}/status/${status}`);
  }

  update(id: number, request: ReservationRequest): Observable<ReservationResponse> {
    return this.http.put<ReservationResponse>(`${this.apiUrl}/${id}`, request);
  }

  changeRoom(id: number, roomId: number): Observable<ReservationResponse> {
    return this.http.patch<ReservationResponse>(`${this.apiUrl}/${id}/room`, { roomId });
  }

  updateGuests(
    id: number,
    primaryGuestId: number | null,
    guestIds: number[]
  ): Observable<ReservationResponse> {
    return this.http.patch<ReservationResponse>(`${this.apiUrl}/${id}/guests`, {
      primaryGuestId,
      guestIds
    });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  cancel(id: number, reason: ReservationCancellationReason): Observable<void> {
    return this.http.patch<void>(`${this.apiUrl}/${id}/cancel`, { reason });
  }

  checkIn(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiUrl}/${id}/check-in`, null);
  }

  checkOut(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiUrl}/${id}/check-out`, null);
  }

  noShow(id: number): Observable<void> {
    return this.http.patch<void>(`${this.apiUrl}/${id}/no-show`, null);
  }

  getByCheckInDate(date: string): Observable<ReservationCheckInResponse[]> {
    const params = new HttpParams().set('date', date);
    return this.http.get<ReservationCheckInResponse[]>(`${this.apiUrl}/check-in`, { params });
  }

  getByCheckOutDate(date: string): Observable<ReservationCheckOutResponse[]> {
    const params = new HttpParams().set('date', date);
    return this.http.get<ReservationCheckOutResponse[]>(`${this.apiUrl}/check-out`, { params });
  }

  getByDate(date: string): Observable<ReservationResponse[]> {
    const params = new HttpParams().set('date', date);
    return this.http.get<ReservationResponse[]>(`${this.apiUrl}/date`, { params });
  }

  getByDateRange(startDate: string, endDate: string): Observable<ReservationResponse[]> {
    const params = new HttpParams()
      .set('startDate', startDate)
      .set('endDate', endDate);

    return this.http.get<ReservationResponse[]>(`${this.apiUrl}/date-range`, { params });
  }

  getComments(id: number): Observable<ReservationCommentResponse[]> {
    return this.http.get<ReservationCommentResponse[]>(`${this.apiUrl}/${id}/comments`);
  }

  createComment(
    id: number,
    request: ReservationCommentRequest
  ): Observable<ReservationCommentResponse> {
    return this.http.post<ReservationCommentResponse>(`${this.apiUrl}/${id}/comments`, request);
  }

  updateComment(
    id: number,
    commentId: number,
    request: ReservationCommentRequest
  ): Observable<ReservationCommentResponse> {
    return this.http.put<ReservationCommentResponse>(
      `${this.apiUrl}/${id}/comments/${commentId}`,
      request
    );
  }

  deleteComment(id: number, commentId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}/comments/${commentId}`);
  }

  getIncludedBreakfasts(id: number): Observable<ReservationIncludedBreakfastResponse[]> {
    return this.http.get<ReservationIncludedBreakfastResponse[]>(
      `${this.apiUrl}/${id}/included-breakfasts`
    );
  }

  updateIncludedBreakfastServed(
    id: number,
    breakfastId: number,
    request: ReservationIncludedBreakfastServedRequest
  ): Observable<ReservationIncludedBreakfastResponse> {
    return this.http.patch<ReservationIncludedBreakfastResponse>(
      `${this.apiUrl}/${id}/included-breakfasts/${breakfastId}/served`,
      request
    );
  }
}

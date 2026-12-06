import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuditLogResponse, HotelUserRequest, HotelUserResponse, HotelUserUpdateRequest } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class HotelUserService {
  private readonly http = inject(HttpClient);

  private url(hotelId: number, suffix = ''): string {
    return `${environment.apiUrl}/api/hotels/${hotelId}/users${suffix}`;
  }

  getByHotel(hotelId: number): Observable<HotelUserResponse[]> {
    return this.http.get<HotelUserResponse[]>(this.url(hotelId));
  }

  create(hotelId: number, request: HotelUserRequest): Observable<HotelUserResponse> {
    return this.http.post<HotelUserResponse>(this.url(hotelId), { ...request, hotelId });
  }

  update(hotelId: number, userId: number, request: HotelUserUpdateRequest): Observable<HotelUserResponse> {
    return this.http.put<HotelUserResponse>(this.url(hotelId, `/${userId}`), request);
  }

  resetPassword(hotelId: number, userId: number, newPassword: string): Observable<void> {
    return this.http.put<void>(this.url(hotelId, `/${userId}/password`), { newPassword });
  }

  getAudit(hotelId: number): Observable<AuditLogResponse[]> {
    return this.http.get<AuditLogResponse[]>(`${environment.apiUrl}/api/audit`, { params: { hotelId } as any });
  }
}

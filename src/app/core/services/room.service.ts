import { environment } from '../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { RoomRequest } from '../models/hotel/room-request.model';
import { RoomResponse } from '../models/hotel/room-response.model';
import { RoomStatusRequest } from '../models/hotel/room-status-request.model';
import { RoomCleanlinessRequest } from '../models/hotel/room-cleanliness-request.model';
import { RoomStatus } from '../models/enums/room-status.enum';

@Injectable({
  providedIn: 'root'
})
export class RoomService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api/rooms`;

  getById(id: number): Observable<RoomResponse> {
    return this.http.get<RoomResponse>(`${this.apiUrl}/${id}`);
  }

  getAll(): Observable<RoomResponse[]> {
    return this.http.get<RoomResponse[]>(this.apiUrl);
  }

  getAllByHotelId(hotelId: number): Observable<RoomResponse[]> {
    return this.http.get<RoomResponse[]>(
      `${this.apiUrl}/hotel/${hotelId}`
    );
  }

  getAllByCategoryId(categoryId: number): Observable<RoomResponse[]> {
    return this.http.get<RoomResponse[]>(
      `${this.apiUrl}/category/${categoryId}`
    );
  }

  getAllByStatus(
    hotelId: number,
    status: RoomStatus
  ): Observable<RoomResponse[]> {
    return this.http.get<RoomResponse[]>(
      `${this.apiUrl}/hotel/${hotelId}/status/${status}`
    );
  }

  getAllByCategoryIdAndStatus(
    categoryId: number,
    status: RoomStatus
  ): Observable<RoomResponse[]> {
    return this.http.get<RoomResponse[]>(
      `${this.apiUrl}/category/${categoryId}/status/${status}`
    );
  }

  create(request: RoomRequest): Observable<RoomResponse> {
    return this.http.post<RoomResponse>(this.apiUrl, request);
  }

  update(id: number, request: RoomRequest): Observable<RoomResponse> {
    return this.http.put<RoomResponse>(
      `${this.apiUrl}/${id}`,
      request
    );
  }

  updateRoomStatus(
    id: number,
    request: RoomStatusRequest
  ): Observable<RoomResponse> {
    return this.http.patch<RoomResponse>(
      `${this.apiUrl}/${id}/status`,
      request
    );
  }

  updateRoomCleanliness(id: number, request: RoomCleanlinessRequest): Observable<RoomResponse> {
    return this.http.patch<RoomResponse>(`${this.apiUrl}/${id}/cleanliness`, request);
  }

  delete(id: number): Observable<string> {
    return this.http.delete(`${this.apiUrl}/${id}`, {
      responseType: 'text'
    });
  }
}

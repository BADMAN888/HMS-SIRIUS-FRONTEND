import { environment } from '../../../environments/environment';

import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { GuestDocumentRequest } from '../models/profile/guest-document-request.model';
import { GuestDocumentResponse } from '../models/profile/guest-document-response.model';

@Injectable({
  providedIn: 'root'
})
export class GuestDocumentService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api/guest-documents`;

  getById(id: number): Observable<GuestDocumentResponse> {
    return this.http.get<GuestDocumentResponse>(`${this.apiUrl}/${id}`);
  }

  getAll(): Observable<GuestDocumentResponse[]> {
    return this.http.get<GuestDocumentResponse[]>(this.apiUrl);
  }

  create(
    profileId: number,
    request: GuestDocumentRequest
  ): Observable<GuestDocumentResponse> {
    return this.http.post<GuestDocumentResponse>(
      `${this.apiUrl}/profile/${profileId}`,
      request
    );
  }

  update(
    id: number,
    request: GuestDocumentRequest
  ): Observable<GuestDocumentResponse> {
    return this.http.put<GuestDocumentResponse>(
      `${this.apiUrl}/${id}`,
      request
    );
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}

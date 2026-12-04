import { environment } from '../../../environments/environment';

import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  HotelDocumentTemplateRequest,
  HotelDocumentTemplateResponse
} from '../models/hotel/hotel-document-template.model';

@Injectable({
  providedIn: 'root'
})
export class HotelDocumentTemplateService {
  private readonly http = inject(HttpClient);

  getAllByHotel(hotelId: number): Observable<HotelDocumentTemplateResponse[]> {
    return this.http.get<HotelDocumentTemplateResponse[]>(
      `${environment.apiUrl}/api/hotels/${hotelId}/document-templates`
    );
  }

  upsert(
    hotelId: number,
    templateKey: string,
    request: HotelDocumentTemplateRequest
  ): Observable<HotelDocumentTemplateResponse> {
    return this.http.put<HotelDocumentTemplateResponse>(
      `${environment.apiUrl}/api/hotels/${hotelId}/document-templates/${templateKey}`,
      request
    );
  }

  resetToDefault(hotelId: number, templateKey: string): Observable<HotelDocumentTemplateResponse> {
    return this.http.delete<HotelDocumentTemplateResponse>(
      `${environment.apiUrl}/api/hotels/${hotelId}/document-templates/${templateKey}`
    );
  }
}

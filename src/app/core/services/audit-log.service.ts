import { environment } from '../../../environments/environment';

import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface AuditLogResponse {
  id: number;
  occurredAt: string;
  actorUserId: number | null;
  actorEmail: string | null;
  actorRole: string | null;
  hotelId: number | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  details: string | null;
  ipAddress: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class AuditLogService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api/audit`;

  list(hotelId: number | null, page = 0, size = 50): Observable<AuditLogResponse[]> {
    const params: Record<string, string | number> = { page, size };
    if (hotelId !== null) params['hotelId'] = hotelId;
    return this.http.get<AuditLogResponse[]>(this.apiUrl, { params });
  }
}

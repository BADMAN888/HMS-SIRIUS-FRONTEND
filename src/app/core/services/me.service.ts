import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MeResponse } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class MeService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api/me`;

  getMe(): Observable<MeResponse> {
    return this.http.get<MeResponse>(this.apiUrl);
  }
}
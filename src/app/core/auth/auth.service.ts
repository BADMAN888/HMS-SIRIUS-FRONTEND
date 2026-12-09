import { environment } from '../../../environments/environment';

import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, finalize, shareReplay, tap } from 'rxjs';

import { AuthRequest } from '../models/auth/auth-request.model';
import { AuthResponse } from '../models/auth/auth-response.model';
import { PreserveTabRouteReuseStrategy } from '../routing/preserve-tab-route-reuse-strategy';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly tabRouteReuse = inject(PreserveTabRouteReuseStrategy);

  private readonly apiUrl = `${environment.apiUrl}/auth`;
  private refreshRequest$: Observable<AuthResponse> | null = null;

  readonly isAuthenticated = signal(
    this.hasValidToken()
  );

  constructor(
    private readonly http: HttpClient,
    private readonly router: Router
  ) {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
  }

  register(request: AuthRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(
        `${this.apiUrl}/register`,
        request,
        { withCredentials: true }
      )
      .pipe(
        tap(response => {
          this.setTokens(
            response.token,
            response.refreshToken
          );
        })
      );
  }

  login(request: AuthRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(
        `${this.apiUrl}/login`,
        request,
        { withCredentials: true }
      )
      .pipe(
        tap(response => {
          this.setTokens(
            response.token,
            response.refreshToken
          );
        })
      );
  }

  refresh(): Observable<AuthResponse> {
    if (this.refreshRequest$) {
      return this.refreshRequest$;
    }

    const request$ = this.http
      .post<AuthResponse>(
        `${this.apiUrl}/refresh`,
        {},
        { withCredentials: true, headers: { 'X-Refresh-Request': '1' } }
      )
      .pipe(
        tap(response => {
          this.setTokens(response.token);
        }),
        finalize(() => {
          if (this.refreshRequest$ === request$) {
            this.refreshRequest$ = null;
          }
        }),
        shareReplay({ bufferSize: 1, refCount: false })
      );

    this.refreshRequest$ = request$;
    return request$;
  }

  getToken(): string | null {
    return this.accessToken;
  }

  setTokens(
    token: string,
    _refreshToken?: string | null
  ): void {
    this.accessToken = token;

    this.isAuthenticated.set(true);
  }

  clearToken(): void {
    this.tabRouteReuse.clear();
    this.accessToken = null;

    this.isAuthenticated.set(false);
  }

  logout(): void {
    this.clearToken();

    this.http
      .post<void>(`${this.apiUrl}/logout`, {}, { withCredentials: true, headers: { 'X-Refresh-Request': '1' } })
      .pipe(
        finalize(() => {
          this.clearToken();
          void this.router.navigate(['/login']);
        })
      )
      .subscribe({ error: () => undefined });
  }

  hasToken(): boolean {
    return !!this.getToken();
  }

  hasValidToken(): boolean {
    const token = this.getToken();

    return !!token && !this.isTokenExpired(token);
  }

  isTokenExpired(token: string): boolean {
    try {
      const payload = token.split('.')[1];

      if (!payload) {
        return true;
      }

      const decodedPayload = JSON.parse(
        atob(
          payload
            .replace(/-/g, '+')
            .replace(/_/g, '/')
        )
      );

      return (
        !decodedPayload.exp ||
        decodedPayload.exp * 1000 <= Date.now()
      );
    } catch {
      return true;
    }
  }

  private accessToken: string | null = null;
}

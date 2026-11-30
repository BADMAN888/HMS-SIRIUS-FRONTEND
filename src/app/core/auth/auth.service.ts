import { environment } from '../../../environments/environment';

import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, finalize, of, shareReplay, tap, throwError } from 'rxjs';

import { AuthRequest } from '../models/auth/auth-request.model';
import { AuthResponse } from '../models/auth/auth-response.model';
import { RefreshTokenRequest } from '../models/auth/refresh-token-request.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly tokenKey = 'access_token';
  private readonly refreshTokenKey = 'refresh_token';
  private readonly apiUrl = `${environment.apiUrl}/auth`;
  private refreshRequest$: Observable<AuthResponse> | null = null;

  readonly isAuthenticated = signal(
    this.hasValidToken()
  );

  constructor(
    private readonly http: HttpClient,
    private readonly router: Router
  ) {}

  register(request: AuthRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(
        `${this.apiUrl}/register`,
        request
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
        request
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

    const refreshToken = this.getRefreshToken();

    if (!refreshToken) {
      return throwError(
        () => new Error('Refresh token is missing')
      );
    }

    const payload: RefreshTokenRequest = {
      refreshToken
    };

    const request$ = this.http
      .post<AuthResponse>(
        `${this.apiUrl}/refresh`,
        payload
      )
      .pipe(
        tap(response => {
          this.setTokens(
            response.token,
            response.refreshToken
          );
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
    return localStorage.getItem(this.tokenKey);
  }

  getRefreshToken(): string | null {
    return localStorage.getItem(this.refreshTokenKey);
  }

  setTokens(
    token: string,
    refreshToken: string
  ): void {
    localStorage.setItem(this.tokenKey, token);
    localStorage.setItem(this.refreshTokenKey, refreshToken);

    this.isAuthenticated.set(true);
  }

  clearToken(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.refreshTokenKey);

    this.isAuthenticated.set(false);
  }

  logout(): void {
    const refreshToken = this.getRefreshToken();
    this.clearToken();

    if (!refreshToken) {
      void this.router.navigate(['/login']);
      return;
    }

    this.http
      .post<void>(`${this.apiUrl}/logout`, { refreshToken })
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

  hasRefreshToken(): boolean {
    return !!this.getRefreshToken();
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
}

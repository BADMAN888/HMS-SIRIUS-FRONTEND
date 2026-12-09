import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { describe, beforeEach, afterEach, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';
import { AuthResponse } from '../models/auth/auth-response.model';
import { PreserveTabRouteReuseStrategy } from '../routing/preserve-tab-route-reuse-strategy';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  const router = { navigate: vi.fn() };

  beforeEach(() => {
    localStorage.clear();
    router.navigate.mockClear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), AuthService, PreserveTabRouteReuseStrategy, { provide: Router, useValue: router }] });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('shares concurrent cookie refresh calls and stores access tokens in memory', () => {
    service.setTokens('old-access', 'old-refresh');
    const results: AuthResponse[] = [];
    service.refresh().subscribe(value => results.push(value));
    service.refresh().subscribe(value => results.push(value));

    const request = http.expectOne('http://localhost:8080/auth/refresh');
    expect(request.request.body).toEqual({});
    expect(request.request.withCredentials).toBe(true);
    request.flush({ token: 'new-access', refreshToken: 'new-refresh' });

    expect(results).toHaveLength(2);
    expect(service.getToken()).toBe('new-access');
    expect(localStorage.length).toBe(0);
  });

  it('clears tokens and redirects after logout fails', () => {
    service.setTokens('access', 'refresh');
    service.logout();
    http.expectOne('http://localhost:8080/auth/logout').flush({}, { status: 500, statusText: 'Server Error' });

    expect(service.hasToken()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
});

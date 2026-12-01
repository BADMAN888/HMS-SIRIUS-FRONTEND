import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { apiErrorMessage } from './api-error-message';

describe('apiErrorMessage', () => {
  it('preserves a backend validation message', () => {
    expect(apiErrorMessage(new HttpErrorResponse({ status: 400, error: { message: 'Некоректний запит' } }), 'Fallback'))
      .toBe('Некоректний запит');
  });

  it('uses a connection message for network failures', () => {
    expect(apiErrorMessage(new HttpErrorResponse({ status: 0 }), 'Fallback'))
      .toContain('сервером');
  });

  it('uses the supplied fallback for other HTTP failures', () => {
    expect(apiErrorMessage(new HttpErrorResponse({ status: 500 }), 'Не вдалося завантажити'))
      .toBe('Не вдалося завантажити');
  });
});

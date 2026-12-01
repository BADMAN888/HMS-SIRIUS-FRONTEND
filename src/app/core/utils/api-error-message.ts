import { HttpErrorResponse } from '@angular/common/http';

function messageFrom(value: unknown): string | null {
  if (typeof value === 'string') {
    const message = value.trim();
    return message && !message.startsWith('<') ? message : null;
  }

  if (typeof value === 'object' && value !== null && 'message' in value) {
    const message = value.message;
    return typeof message === 'string' && message.trim() ? message.trim() : null;
  }

  return null;
}

/** Preserve a backend validation message and provide a useful fallback for transport errors. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const backendMessage = messageFrom(error.error);
    if (backendMessage) return backendMessage;
    if (error.status === 0) return 'Не вдалося зв’язатися із сервером. Перевірте з’єднання й повторіть спробу.';
    return fallback;
  }

  return messageFrom(error) ?? (error instanceof Error && error.message ? error.message : fallback);
}

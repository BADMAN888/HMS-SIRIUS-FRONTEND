import { describe, expect, it } from 'vitest';
import { ReservationHistoryResponse } from '../../../../core/models/reservation/reservation-history-response.model';
import { reservationAudit } from './reservation-audit';

describe('reservationAudit', () => {
  const row = (id: number, action: string): ReservationHistoryResponse => ({
    id, reservationId: 1, action, userName: 'Працівник ' + id, field: '', oldValue: null,
    newValue: null, changedAt: '2026-12-01T12:00:00'
  });
  it('separates creation and the latest reservation edit from comments', () => {
    const result = reservationAudit([row(4, 'COMMENT_ADDED'), row(3, 'UPDATED'), row(2, 'UPDATED'), row(1, 'CREATED')]);
    expect(result.created?.id).toBe(1);
    expect(result.edited?.id).toBe(3);
  });
  it('leaves missing history empty', () => {
    expect(reservationAudit([])).toEqual({ created: null, edited: null });
    expect(reservationAudit([row(1, 'CREATED')]).edited).toBeNull();
  });
});

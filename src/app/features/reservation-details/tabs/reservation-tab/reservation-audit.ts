import { ReservationHistoryResponse } from '../../../../core/models/reservation/reservation-history-response.model';

// The history endpoint returns entries newest first.
export function reservationAudit(history: ReservationHistoryResponse[]) {
  return {
    created: history.find(item => item.action === 'CREATED') ?? null,
    edited: history.find(item => item.action !== 'CREATED' && !item.action.startsWith('COMMENT_')) ?? null
  };
}

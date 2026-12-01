import { FolioStatus } from '../enums/folio-status.enum';
import { AccrualResponse } from './accrual-response.model';
import { PaymentResponse } from './payment-response.model';

export interface FolioResponse {
  id: number;
  hotelId: number;
  reservationId: number | null;
  groupBookingId?: number | null;
  groupBookingName?: string | null;
  groupBookingReference?: string | null;
  recipientId: number | null;
  payerId: number | null;
  serviceProviderId: number | null;
  serviceProviderName: string | null;
  status: FolioStatus;
  totalAmount: number;
  paidAmount: number;
  balance: number;
  createdAt: string;
  closedAt: string | null;
  accruals: AccrualResponse[];
  payments: PaymentResponse[];
}

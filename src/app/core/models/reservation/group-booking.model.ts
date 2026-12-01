import { ReservationResponse } from './reservation-response.model';
import { AccrualResponse } from '../billing/accrual-response.model';

export interface GroupBookingRoomRequest {
  roomId: number;
  rateId: number;
  paymentCategoryId: number;
  primaryGuestId: number | null;
  guestIds: number[];
  adults: number;
  children: number;
  roomLocked: boolean;
  guestName: string;
  checkIn?: string;
  checkOut?: string;
  taxStatus?: string;
  sourceCompanyId?: number | null;
  operatorCompanyId?: number | null;
  bookingSource?: string;
  comment?: string;
}

export interface GroupBookingCreateRequest {
  hotelId: number;
  groupName: string;
  organizerName: string;
  contactPhone: string;
  contactEmail: string | null;
  checkIn: string;
  checkOut: string;
  notes: string;
  externalBookingNumber: string;
  bookingSource: string;
  taxStatus: string;
  sourceCompanyId?: number | null;
  operatorCompanyId?: number | null;
  rateId?: number | null;
  managerId?: number | null;
  adults?: number;
  children?: number;
  reservations: GroupBookingRoomRequest[];
}

export interface GroupBookingUpdateRequest {
  groupName: string;
  organizerName: string;
  contactPhone: string;
  contactEmail: string | null;
  checkIn: string;
  checkOut: string;
  notes: string;
  sourceCompanyId?: number | null;
  operatorCompanyId?: number | null;
  rateId?: number | null;
  managerId?: number | null;
  adults?: number;
  children?: number;
}

export interface GroupBookingRoomAddRequest extends GroupBookingRoomRequest {
  checkIn: string;
  checkOut: string;
}

export interface GroupBookingAddReservationsRequest {
  reservations: GroupBookingRoomAddRequest[];
}

export interface GroupBookingSummary {
  id: number;
  reference: string;
  groupName: string;
  organizerName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  checkIn: string;
  checkOut: string;
  status: 'CONFIRMED' | 'IN_HOUSE' | 'PARTIAL' | 'COMPLETED' | 'CANCELLED';
  reservationCount: number;
  guestCount: number;
  totalAmount: number;
  paidAmount: number;
  balance: number;
  hotelId?: number;
  hotelName?: string;
  managerId?: number | null;
  managerName?: string | null;
  sourceCompanyId?: number | null;
  operatorCompanyId?: number | null;
  rateId?: number | null;
  adults?: number;
  children?: number;
}

export interface GroupBookingReservation {
  reservation: ReservationResponse;
  totalAmount: number;
  paidAmount: number;
  balance: number;
}

export interface GroupBookingDetails {
  group: GroupBookingSummary;
  notes: string | null;
  reservations: GroupBookingReservation[];
}

export interface GroupBookingPage {
  content: GroupBookingSummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface GroupManager {
  id: number;
  fullName: string;
  email: string;
  role: string;
  hotelId: number | null;
}

export interface GroupAccrualItem extends AccrualResponse {
  roomNumber: string;
  guestName: string;
  isGroupFolio: boolean;
  isAccommodation: boolean;
  isTouristTax: boolean;
  isMinibar: boolean;
}

export interface GroupAccrualTransferRequest {
  accrualIds: number[];
  targetFolioId?: number | null;
  returnToGuest?: boolean;
}

export interface GroupFolioConsolidateRequest {
  folioIds: number[];
  accrualIds?: number[];
  targetFolioId?: number | null;
}

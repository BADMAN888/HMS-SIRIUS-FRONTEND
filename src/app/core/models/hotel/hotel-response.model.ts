import { LegalEntityResponse } from '../legal-entity-response.model';

export interface HotelResponse {
  id: number;
  hotelName: string;
  description: string | null;
  address: string | null;
  email: string | null;
  phone: string | null;
  checkInTime: string | null;
  earlyCheckInTime: string | null;
  checkOutTime: string | null;
  lateCheckOutTime: string | null;
  earlyCheckInFeePercent: number;
  lateCheckOutFeePercent: number;
  childFreeMaxAge: number;
  childMaxAge: number;
  vatPercent: number;
  touristTaxResidentRate: number;
  touristTaxNonResidentRate: number;
  legalEntities: LegalEntityResponse[];
}

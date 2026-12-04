export interface HotelRequest {
  hotelName: string;
  description?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  checkInTime?: string | null;
  earlyCheckInTime?: string | null;
  checkOutTime?: string | null;
  lateCheckOutTime?: string | null;
  earlyCheckInFeePercent?: number | null;
  lateCheckOutFeePercent?: number | null;
  childFreeMaxAge?: number | null;
  childMaxAge?: number | null;
  vatPercent?: number | null;
  touristTaxResidentRate?: number | null;
  touristTaxNonResidentRate?: number | null;
}

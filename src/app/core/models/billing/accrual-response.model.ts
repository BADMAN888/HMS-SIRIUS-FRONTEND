export interface AccrualTaxResponse {
  id: number;
  taxRateId: number | null;
  taxName: string;
  taxType: string;
  calculationMethod: string;
  rate: number;
  baseAmount: number;
  taxAmount: number;
  inclusive: boolean;
}

export interface AccrualResponse {
  id: number;
  hotelId: number;
  reservationId: number | null;
  recipientId: number | null;
  folioId: number | null;
  facilityId: number | null;
  serviceComponentId: number | null;
  sourceRateComponentId: number | null;
  includedComponent: boolean;
  componentPriceSource: string | null;
  componentQuantityBasis: string | null;
  componentMultiplier: number | null;
  name: string;
  unitPrice: number;
  quantity: number;
  netAmount?: number;
  taxAmount?: number;
  amount: number;
  taxes?: AccrualTaxResponse[];
  serviceDate: string;
  accruedAt: string;
  active: boolean;
}

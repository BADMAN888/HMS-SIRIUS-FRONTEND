import { TaxBaseType, TaxCalculationMethod, TaxType } from '../enums/tax-type.enum';

export interface TaxRateRequest {
  hotelId: number;
  name: string;
  taxType: TaxType;
  calculationMethod: TaxCalculationMethod;
  baseType: TaxBaseType;
  rate: number;
  inclusive: boolean;
  active: boolean;
}

export interface TaxRateResponse {
  id: number;
  hotelId: number;
  name: string;
  taxType: TaxType;
  calculationMethod: TaxCalculationMethod;
  baseType: TaxBaseType;
  rate: number;
  inclusive: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

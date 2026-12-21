import { FacilityType } from '../enums/facility-type.enum';
import { TaxStatus } from '../enums/tax-status.enum';
import { ServiceCategory } from '../enums/service-category.enum';
import { TaxRateResponse } from './tax-rate.model';

export interface FacilityResponse {
  id: number;
  hotelId: number;
  name: string;
  description: string | null;
  unit: string;
  active: boolean;
  type: FacilityType;
  taxStatus: TaxStatus | null;
  category: ServiceCategory | null;
  taxRates?: TaxRateResponse[];
}

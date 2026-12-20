import { FacilityType } from '../enums/facility-type.enum';
import { TaxStatus } from '../enums/tax-status.enum';
import { FacilityTaxType } from '../enums/facility-tax-type.enum';
import { ServiceCategory } from '../enums/service-category.enum';

export interface FacilityResponse {
  id: number;
  hotelId: number;
  name: string;
  description: string | null;
  unit: string;
  active: boolean;
  type: FacilityType;
  taxStatus: TaxStatus | null;
  taxType: FacilityTaxType | null;
  category: ServiceCategory | null;
}

import { FacilityType } from '../enums/facility-type.enum';

export interface PriceListItemRequest {
  facilityId: number;
  price: number;
}

export interface BulkPriceListItemsRequest {
  items: PriceListItemRequest[];
}

export interface PriceListItemResponse {
  id: number;
  priceListId: number;
  facilityId: number;
  facilityName: string;
  facilityUnit: string;
  facilityType: FacilityType;
  price: number;
}

export interface PriceListRequest {
  hotelId: number;
  name: string;
  description: string;
  currency: string;
  active: boolean;
}

export interface PriceListResponse {
  id: number;
  hotelId: number;
  name: string;
  description: string;
  currency: string;
  basePrice: number | null;
  active: boolean;
  itemCount: number;
  items: PriceListItemResponse[];
}

export interface ClonePriceListRequest {
  name: string;
  percentDelta: number | null;
  fixedDelta: number | null;
  roundTo: number | null;
}

export interface AdjustPriceListRequest {
  percentDelta: number | null;
  fixedDelta: number | null;
  roundTo: number | null;
  includeBasePrice: boolean;
  includeItems: boolean;
}

export interface RatePriceListRequest {
  priceListId: number;
  validFrom: string;
  validTo: string | null;
  priority: number;
  daysOfWeek: number[];
}

export interface RatePriceListResponse {
  id: number;
  rateId: number;
  priceListId: number;
  priceListName: string;
  currency: string;
  basePrice: number | null;
  itemCount: number;
  validFrom: string;
  validTo: string | null;
  priority: number;
  daysOfWeek: number[];
}

export interface RateCalendarCell {
  date: string;
  priceListId: number | null;
  priceListName: string | null;
  basePrice: number | null;
  priority: number;
  fallbackPrice: boolean;
}

export interface RateCalendarRow {
  rateId: number;
  rateName: string;
  categoryId: number;
  categoryName: string;
  currency: string;
  active: boolean;
  gapDays: number;
  cells: RateCalendarCell[];
}

export interface RateCalendarResponse {
  from: string;
  to: string;
  dates: string[];
  rows: RateCalendarRow[];
}

export interface RoomCategoryRequest {
  name: string;
  description: string;
  countOfBeds: number;
  hotelId: number;
  areaSqm?: number | null;
  maxAdults?: number | null;
  maxChildren?: number | null;
  bedType?: string | null;
  amenities?: string | null;
}

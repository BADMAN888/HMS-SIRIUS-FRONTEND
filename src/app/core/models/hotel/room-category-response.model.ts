export interface RoomCategoryResponse {
  id: number;
  name: string;
  description: string;
  countOfBeds: number;
  hotelId: number;
  areaSqm?: number | null;
  maxAdults?: number;
  maxChildren?: number;
  bedType?: string | null;
  amenities?: string | null;
}

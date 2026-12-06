import { RoomStatus } from '../enums/room-status.enum';
import { RoomView } from '../enums/room-view.enum';
import { HotelGridReservationResponse } from './hotel-grid-reservation-response.model';
import { HotelGridRepairResponse } from './hotel-grid-repair-response.model';

export interface HotelGridRoomResponse {
  id: number;
  roomNumber: string;
  floor: number | null;
  status: RoomStatus;
  clean: boolean;
  roomView: RoomView;
  hotelId: number;
  hotelName: string;
  categoryId: number;
  categoryName: string;
  reservations: HotelGridReservationResponse[];
  repairs: HotelGridRepairResponse[];
}



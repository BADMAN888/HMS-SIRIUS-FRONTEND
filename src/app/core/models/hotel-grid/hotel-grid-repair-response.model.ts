import { RoomUnavailabilityStatus } from '../enums/room-unavailability-status.enum';

export interface HotelGridRepairResponse {
  id: number;
  status: RoomUnavailabilityStatus;
  startAt: string;
  endAt: string;
  reason: string;
  completedAt: string | null;
}

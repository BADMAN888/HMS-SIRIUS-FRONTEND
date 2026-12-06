import { RoomUnavailabilityStatus } from '../enums/room-unavailability-status.enum';

export interface RoomUnavailabilityUpdateRequest {
  startAt: string;
  endAt: string;
  reason: string;
}

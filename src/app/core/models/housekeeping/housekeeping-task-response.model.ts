import { RoomStatus } from '../enums/room-status.enum';
import { HousekeepingTaskStatus } from './housekeeping-task-status.enum';
import { HousekeepingTaskType } from './housekeeping-task-type.enum';

export interface HousekeepingChecklistItemResponse {
  id: number;
  title: string;
  required: boolean;
  completed: boolean;
  sortOrder: number;
  completedByName: string | null;
  completedAt: string | null;
  notes: string | null;
}

export interface HousekeepingTaskResponse {
  id: number;
  roomId: number;
  roomNumber: string;
  floor: number | null;
  building: string | null;
  roomStatus: RoomStatus;
  roomClean: boolean;
  departureReservationId: number | null;
  departureGuest: string | null;
  checkOutAt: string | null;
  arrivalReservationId: number | null;
  arrivalGuest: string | null;
  checkInAt: string | null;
  taskType: HousekeepingTaskType;
  status: HousekeepingTaskStatus;
  attendantNumber: number;
  assignedStaffId: number | null;
  assignedStaffName: string | null;
  priority: number;
  manualPriority: number | null;
  estimatedMinutes: number;
  notes: string | null;
  overdue: boolean;
  dueAt: string | null;
  startedAt: string | null;
  cleanedAt: string | null;
  inspectedAt: string | null;
  cleanedByName: string | null;
  inspectedByName: string | null;
  inspectionNotes: string | null;
  rejectionReason: string | null;
  attemptCount: number;
  completedAt: string | null;
  checklistCompletedCount: number;
  checklistTotalCount: number;
  checklistItems: HousekeepingChecklistItemResponse[];
}

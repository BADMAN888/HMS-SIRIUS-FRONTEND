import { HousekeepingTaskResponse } from './housekeeping-task-response.model';

export interface HousekeepingStaffRequest {
  fullName: string;
  phone?: string | null;
  userId?: number | null;
  available?: boolean;
  active?: boolean;
  notes?: string | null;
}

export interface HousekeepingStaffResponse {
  id: number;
  hotelId: number;
  userId: number | null;
  userEmail: string | null;
  fullName: string;
  phone: string | null;
  available: boolean;
  active: boolean;
  notes: string | null;
  activeTasksCount: number;
  completedTasksCount: number;
  workloadMinutes: number;
}

export interface HousekeepingDashboardResponse {
  totalRooms: number;
  dirtyRooms: number;
  cleaningRooms: number;
  awaitingInspectionRooms: number;
  readyRooms: number;
  repairRooms: number;
  totalTasksToday: number;
  completedTasksToday: number;
  overdueTasksToday: number;
  urgentTasks: HousekeepingTaskResponse[];
}

export interface HousekeepingLogResponse {
  id: number;
  taskId: number | null;
  roomId: number | null;
  roomNumber: string | null;
  staffId: number | null;
  staffName: string | null;
  actorUserId: number | null;
  actorEmail: string | null;
  eventType: string;
  previousState: string | null;
  newState: string | null;
  note: string | null;
  occurredAt: string;
}

export interface HousekeepingTaskInspectRequest {
  approved: boolean;
  rejectionReason?: string | null;
  inspectionNotes?: string | null;
}

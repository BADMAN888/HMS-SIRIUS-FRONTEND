import { environment } from '../../../environments/environment';
import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { HousekeepingPlanGenerateRequest } from '../models/housekeeping/housekeeping-plan-generate-request.model';
import { HousekeepingPlanResponse } from '../models/housekeeping/housekeeping-plan-response.model';
import {
  HousekeepingChecklistItemResponse,
  HousekeepingTaskResponse
} from '../models/housekeeping/housekeeping-task-response.model';
import { HousekeepingTaskUpdateRequest } from '../models/housekeeping/housekeeping-task-update-request.model';
import {
  HousekeepingDashboardResponse,
  HousekeepingLogResponse,
  HousekeepingStaffRequest,
  HousekeepingStaffResponse,
  HousekeepingTaskInspectRequest
} from '../models/housekeeping/housekeeping-extended.model';

@Injectable({ providedIn: 'root' })
export class HousekeepingService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/api/housekeeping`;

  getDashboard(hotelId: number, date?: string): Observable<HousekeepingDashboardResponse> {
    let params = new HttpParams().set('hotelId', hotelId);
    if (date) params = params.set('date', date);
    return this.http.get<HousekeepingDashboardResponse>(`${this.apiUrl}/dashboard`, { params });
  }

  getPlan(hotelId: number, date: string): Observable<HousekeepingPlanResponse> {
    const params = new HttpParams().set('hotelId', hotelId).set('date', date);
    return this.http.get<HousekeepingPlanResponse>(`${this.apiUrl}/plans`, { params });
  }

  generate(request: HousekeepingPlanGenerateRequest): Observable<HousekeepingPlanResponse> {
    return this.http.post<HousekeepingPlanResponse>(`${this.apiUrl}/plans/generate`, request);
  }

  updateTask(taskId: number, request: HousekeepingTaskUpdateRequest): Observable<HousekeepingTaskResponse> {
    return this.http.patch<HousekeepingTaskResponse>(`${this.apiUrl}/tasks/${taskId}`, request);
  }

  inspectTask(taskId: number, request: HousekeepingTaskInspectRequest): Observable<HousekeepingTaskResponse> {
    return this.http.post<HousekeepingTaskResponse>(`${this.apiUrl}/tasks/${taskId}/inspect`, request);
  }

  updateChecklistItem(
    taskId: number,
    itemId: number,
    completed: boolean,
    notes: string | null = null
  ): Observable<HousekeepingChecklistItemResponse> {
    return this.http.patch<HousekeepingChecklistItemResponse>(
      `${this.apiUrl}/tasks/${taskId}/checklist/${itemId}`,
      { completed, notes }
    );
  }

  getStaff(hotelId: number, date?: string): Observable<HousekeepingStaffResponse[]> {
    let params = new HttpParams().set('hotelId', hotelId);
    if (date) params = params.set('date', date);
    return this.http.get<HousekeepingStaffResponse[]>(`${this.apiUrl}/staff`, { params });
  }

  createStaff(hotelId: number, request: HousekeepingStaffRequest): Observable<HousekeepingStaffResponse> {
    const params = new HttpParams().set('hotelId', hotelId);
    return this.http.post<HousekeepingStaffResponse>(`${this.apiUrl}/staff`, request, { params });
  }

  updateStaff(hotelId: number, staffId: number, request: HousekeepingStaffRequest): Observable<HousekeepingStaffResponse> {
    const params = new HttpParams().set('hotelId', hotelId);
    return this.http.put<HousekeepingStaffResponse>(`${this.apiUrl}/staff/${staffId}`, request, { params });
  }

  setStaffAvailability(hotelId: number, staffId: number, available: boolean): Observable<HousekeepingStaffResponse> {
    const params = new HttpParams().set('hotelId', hotelId).set('available', available);
    return this.http.patch<HousekeepingStaffResponse>(`${this.apiUrl}/staff/${staffId}/availability`, {}, { params });
  }

  getHotelLogs(hotelId: number): Observable<HousekeepingLogResponse[]> {
    const params = new HttpParams().set('hotelId', hotelId);
    return this.http.get<HousekeepingLogResponse[]>(`${this.apiUrl}/logs`, { params });
  }

  getTaskLogs(taskId: number): Observable<HousekeepingLogResponse[]> {
    return this.http.get<HousekeepingLogResponse[]>(`${this.apiUrl}/tasks/${taskId}/logs`);
  }
}

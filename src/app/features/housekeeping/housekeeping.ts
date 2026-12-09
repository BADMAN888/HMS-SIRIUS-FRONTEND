import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, of, throwError } from 'rxjs';
import { RoomResponse } from '../../core/models/hotel/room-response.model';
import { ReservationResponse } from '../../core/models/reservation/reservation-response.model';
import { RoomUnavailabilityResponse } from '../../core/models/hotel/room-unavailability-response.model';
import { RoomStatus } from '../../core/models/enums/room-status.enum';
import { RoomUnavailabilityStatus } from '../../core/models/enums/room-unavailability-status.enum';
import { ReservationStatus } from '../../core/models/enums/reservation-status.enum';
import { HousekeepingTaskStatus } from '../../core/models/housekeeping/housekeeping-task-status.enum';
import { HousekeepingTaskType } from '../../core/models/housekeeping/housekeeping-task-type.enum';
import { HousekeepingPlanResponse } from '../../core/models/housekeeping/housekeeping-plan-response.model';
import {
  HousekeepingChecklistItemResponse,
  HousekeepingTaskResponse
} from '../../core/models/housekeeping/housekeeping-task-response.model';
import {
  HousekeepingDashboardResponse,
  HousekeepingLogResponse,
  HousekeepingStaffResponse
} from '../../core/models/housekeeping/housekeeping-extended.model';
import { HotelUserResponse } from '../../core/models/user.model';
import { HotelContextService } from '../../core/services/hotel-context.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { RoomService } from '../../core/services/room.service';
import { ReservationService } from '../../core/services/reservation.service';
import { RoomUnavailabilityService } from '../../core/services/room-unavailability.service';
import { HousekeepingService } from '../../core/services/housekeeping.service';
import { MeService } from '../../core/services/me.service';
import { StayPeriodPicker } from '../../shared/stay-period-picker/stay-period-picker';
import { DatePicker } from '../../shared/date-picker/date-picker';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

type HousekeepingTab = 'overview' | 'tasks' | 'repairs' | 'inspection' | 'history';

@Component({
  selector: 'app-housekeeping',
  standalone: true,
  imports: [FormsModule, DatePipe, StayPeriodPicker, DatePicker, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './housekeeping.html',
  styleUrl: './housekeeping.scss'
})
export class Housekeeping implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly hotelContext = inject(HotelContextService);
  private readonly roomApi = inject(RoomService);
  private readonly reservationApi = inject(ReservationService);
  private readonly repairApi = inject(RoomUnavailabilityService);
  private readonly housekeepingApi = inject(HousekeepingService);
  private readonly meApi = inject(MeService);

  readonly hotels = this.hotelContext.hotels;
  readonly hotelId = this.hotelContext.selectedHotelId;
  readonly date = signal(this.localDate(new Date()));
  readonly rooms = signal<RoomResponse[]>([]);
  readonly reservations = signal<ReservationResponse[]>([]);
  readonly repairs = signal<RoomUnavailabilityResponse[]>([]);
  readonly plan = signal<HousekeepingPlanResponse | null>(null);
  readonly dashboard = signal<HousekeepingDashboardResponse | null>(null);
  readonly staff = signal<HousekeepingStaffResponse[]>([]);
  readonly logs = signal<HousekeepingLogResponse[]>([]);
  readonly routeSection = signal<HousekeepingTab>('overview');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly canInspect = signal(false);

  // Filters
  readonly query = signal('');
  readonly floorFilter = signal('');
  readonly buildingFilter = signal('');
  readonly statusFilter = signal('');
  readonly staffFilter = signal('');
  readonly logFilter = signal('');

  // Task details drawer
  readonly selectedTaskId = signal<number | null>(null);
  readonly taskLogs = signal<HousekeepingLogResponse[]>([]);
  readonly detailNotes = signal('');
  readonly detailManualPriority = signal<number | null>(null);
  readonly inspectNotes = signal('');
  readonly rejectReason = signal('');
  readonly rejectingTaskId = signal<number | null>(null);

  // Repairs
  readonly repairRoomIds = signal<number[]>([]);
  readonly roomStatuses = Object.values(RoomStatus);
  readonly taskStatuses = Object.values(HousekeepingTaskStatus);
  readonly repairStatuses = Object.values(RoomUnavailabilityStatus);
  attendantCount = 3;
  readonly repairStartAt = signal(`${this.localDate(new Date())}T08:00`);
  readonly repairEndAt = signal(`${this.localDate(this.addDays(new Date(), 1))}T18:00`);
  repairStatus = RoomUnavailabilityStatus.OUT_OF_SERVICE;
  repairReason = '';
  readonly editingRepairId = signal<number | null>(null);
  readonly editingRepairStartAt = signal('');
  readonly editingRepairEndAt = signal('');
  editingRepairReason = '';

  private lastLoadedHotelId: number | null | undefined;
  private dayRequestVersion = 0;

  constructor() {
    effect(() => {
      if (!this.hotelContext.ready()) return;
      const hotelId = this.hotelContext.selectedHotelId();
      if (hotelId === this.lastLoadedHotelId) return;
      this.lastLoadedHotelId = hotelId;
      this.clearHotelData();
      if (hotelId !== null) { this.loadAll(); if (this.routeSection() === 'history') this.loadLogs(hotelId); }
    });
  }

  readonly floors = computed(() =>
    [...new Set(this.rooms().map(r => r.floor).filter((f): f is number => f !== null))].sort((a, b) => a - b)
  );
  readonly buildings = computed(() =>
    [...new Set(this.rooms().map(r => r.building?.trim()).filter((b): b is string => Boolean(b)))].sort()
  );

  readonly filteredTasks = computed(() => {
    const tasks = this.plan()?.tasks ?? [];
    const q = this.query().trim().toLocaleLowerCase();
    const floor = this.floorFilter();
    const building = this.buildingFilter();
    const status = this.statusFilter();
    const staffId = this.staffFilter();

    return tasks
      .filter(task => {
        if (q && !task.roomNumber.toLocaleLowerCase().includes(q)) return false;
        if (floor && String(task.floor ?? '') !== floor) return false;
        if (building && (task.building ?? '') !== building) return false;
        if (status && task.status !== status) return false;
        if (staffId && String(task.assignedStaffId ?? '') !== staffId) return false;
        return true;
      })
      .slice()
      .sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.priority - b.priority || a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }));
  });

  readonly inspectionTasks = computed(() =>
    (this.plan()?.tasks ?? []).filter(t => t.status === HousekeepingTaskStatus.CLEANED)
  );

  readonly activeRepairsCount = computed(() =>
    this.repairs().filter(r => !r.completedAt).length
  );

  readonly selectedTask = computed(() => {
    const id = this.selectedTaskId();
    if (!id) return null;
    return this.plan()?.tasks.find(t => t.id === id)
      ?? this.dashboard()?.urgentTasks.find(t => t.id === id)
      ?? null;
  });

  readonly filteredLogs = computed(() => {
    const q = this.logFilter().trim().toLocaleLowerCase();
    return this.logs().filter(log => {
      if (!q) return true;
      return (log.roomNumber ?? '').toLocaleLowerCase().includes(q)
        || (log.staffName ?? '').toLocaleLowerCase().includes(q)
        || (log.actorEmail ?? '').toLocaleLowerCase().includes(q)
        || this.logEventLabel(log.eventType).toLocaleLowerCase().includes(q);
    });
  });

  readonly filteredRooms = computed(() => this.rooms().filter(room =>
    (!this.floorFilter() || String(room.floor) === this.floorFilter()) &&
    (!this.query().trim() || room.roomNumber.toLocaleLowerCase().includes(this.query().trim().toLocaleLowerCase()))
  ));

  ngOnInit(): void {
    this.syncSectionFromUrl();
    this.router.events.pipe(filter(event => event instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.syncSectionFromUrl());
    this.loading.set(true);
    this.meApi.getMe().subscribe({
      next: me => {
        const isHousekeepingOnly = me.role === 'HOUSEKEEPING';
        const canInspect = !isHousekeepingOnly
          || Boolean(me.permissions?.includes('HOTEL_SETTINGS_MANAGE') || me.permissions?.includes('RESERVATIONS_MANAGE'));
        this.canInspect.set(canInspect);
      },
      error: () => this.canInspect.set(false)
    });
    this.hotelContext.loadHotels().subscribe({ error: error => this.fail(error) });
  }

  changeDate(value: string): void {
    if (!value) return;
    this.date.set(value);
    this.loadAll();
  }

  selectTab(tab: HousekeepingTab): void { void this.router.navigate([tab], { relativeTo: this.route }); }

  private syncSectionFromUrl(): void {
    const section = this.router.url.split('?')[0].split('/').filter(Boolean).at(-1) as HousekeepingTab | undefined;
    if (!section || !['overview', 'tasks', 'repairs', 'inspection', 'history'].includes(section)) return;
    const changed = this.routeSection() !== section;
    this.routeSection.set(section);
    if (changed) this.error.set('');
    if (section === 'history' && changed) { const hotelId = this.hotelId(); if (hotelId !== null) this.loadLogs(hotelId); }
  }

  loadAll(preserveNotice = false): void {
    const hotelId = this.hotelId();
    if (hotelId === null) return;
    const requestVersion = ++this.dayRequestVersion;
    const date = this.date();
    const startAt = `${date}T00:00:00`;
    const endAt = `${this.localDate(this.addDays(new Date(`${date}T12:00:00`), 1))}T00:00:00`;

    this.loading.set(true);
    this.error.set('');
    if (!preserveNotice) this.notice.set('');

    forkJoin({
      rooms: this.roomApi.getAllByHotelId(hotelId),
      reservations: this.reservationApi.getByDate(date),
      repairs: this.repairApi.getByHotelAndPeriod(hotelId, startAt, endAt),
      dashboard: this.housekeepingApi.getDashboard(hotelId, date),
      staff: this.housekeepingApi.getStaff(hotelId, date),
      plan: this.housekeepingApi.getPlan(hotelId, date).pipe(
        catchError(error => error?.status === 404 ? of(null) : throwError(() => error))
      )
    }).subscribe({
      next: data => {
        if (requestVersion !== this.dayRequestVersion || this.hotelContext.selectedHotelId() !== hotelId) return;
        this.rooms.set(data.rooms ?? []);
        this.reservations.set((data.reservations ?? []).filter(
          r => r.room.hotelId === hotelId && r.status !== ReservationStatus.CANCELLED && r.status !== ReservationStatus.NO_SHOW
        ));
        this.repairs.set(data.repairs ?? []);
        this.dashboard.set(data.dashboard);
        this.staff.set(data.staff ?? []);
        this.plan.set(data.plan);
        if (data.plan) this.attendantCount = data.plan.attendantCount;
        this.loading.set(false);
      },
      error: error => {
        if (requestVersion === this.dayRequestVersion && this.hotelContext.selectedHotelId() === hotelId) this.fail(error);
      }
    });
  }

  prepareWork(): void {
    const hotelId = this.hotelId();
    if (!hotelId || !Number.isInteger(this.attendantCount) || this.attendantCount < 1 || this.attendantCount > 50) {
      this.error.set('Вкажіть від 1 до 50 покоївок.');
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    this.housekeepingApi.generate({ hotelId, serviceDate: this.date(), attendantCount: this.attendantCount }).subscribe({
      next: plan => {
        this.plan.set(plan);
        this.saving.set(false);
        this.notice.set(`План оновлено: ${plan.tasks.length} завдань.`);
        this.refreshDashboardAndStaff();
      },
      error: error => this.fail(error)
    });
  }

  openTaskDetails(task: HousekeepingTaskResponse): void {
    this.selectedTaskId.set(task.id);
    this.detailNotes.set(task.notes ?? '');
    this.detailManualPriority.set(task.manualPriority);
    this.housekeepingApi.getTaskLogs(task.id).subscribe({
      next: list => this.taskLogs.set(list ?? []),
      error: () => this.taskLogs.set([])
    });
  }

  closeTaskDetails(): void {
    this.selectedTaskId.set(null);
    this.taskLogs.set([]);
  }

  assignStaffToTask(task: HousekeepingTaskResponse, staffIdValue: string | number): void {
    const staffId = Number(staffIdValue) || null;
    this.saving.set(true);
    this.error.set('');
    this.housekeepingApi.updateTask(task.id, {
      attendantNumber: task.attendantNumber,
      status: task.status,
      notes: task.notes,
      assignedStaffId: staffId,
      manualPriority: task.manualPriority
    }).subscribe({
      next: updated => this.applyUpdatedTask(updated, 'Працівника призначено.'),
      error: error => this.fail(error)
    });
  }

  changeTaskStatus(task: HousekeepingTaskResponse, status: HousekeepingTaskStatus): void {
    this.saving.set(true);
    this.error.set('');
    this.housekeepingApi.updateTask(task.id, {
      attendantNumber: task.attendantNumber,
      status,
      notes: this.selectedTaskId() === task.id ? this.detailNotes() : task.notes,
      assignedStaffId: task.assignedStaffId,
      manualPriority: this.selectedTaskId() === task.id ? this.detailManualPriority() : task.manualPriority
    }).subscribe({
      next: updated => this.applyUpdatedTask(updated, `Статус змінено на «${this.taskStatusLabel(updated.status)}».`),
      error: error => this.fail(error)
    });
  }

  saveTaskDetails(task: HousekeepingTaskResponse): void {
    this.saving.set(true);
    this.error.set('');
    this.housekeepingApi.updateTask(task.id, {
      attendantNumber: task.attendantNumber,
      status: task.status,
      notes: this.detailNotes().trim() || null,
      assignedStaffId: task.assignedStaffId,
      manualPriority: this.detailManualPriority()
    }).subscribe({
      next: updated => this.applyUpdatedTask(updated, 'Деталі завдання збережено.'),
      error: error => this.fail(error)
    });
  }

  toggleChecklistItem(task: HousekeepingTaskResponse, item: HousekeepingChecklistItemResponse, completed: boolean): void {
    this.saving.set(true);
    this.error.set('');
    this.housekeepingApi.updateChecklistItem(task.id, item.id, completed, item.notes).subscribe({
      next: updatedItem => {
        const patchTask = (t: HousekeepingTaskResponse): HousekeepingTaskResponse => {
          if (t.id !== task.id) return t;
          const nextItems = t.checklistItems.map(i => i.id === updatedItem.id ? updatedItem : i);
          return {
            ...t,
            checklistItems: nextItems,
            checklistCompletedCount: nextItems.filter(i => i.completed).length
          };
        };
        this.plan.update(p => p ? { ...p, tasks: p.tasks.map(patchTask) } : p);
        this.saving.set(false);
        if (this.selectedTaskId() === task.id) {
          this.housekeepingApi.getTaskLogs(task.id).subscribe({ next: list => this.taskLogs.set(list ?? []) });
        }
      },
      error: error => this.fail(error)
    });
  }

  approveInspection(task: HousekeepingTaskResponse): void {
    this.saving.set(true);
    this.error.set('');
    this.housekeepingApi.inspectTask(task.id, {
      approved: true,
      inspectionNotes: this.inspectNotes().trim() || null
    }).subscribe({
      next: updated => {
        this.inspectNotes.set('');
        this.applyUpdatedTask(updated, `Номер ${updated.roomNumber} пройшов перевірку та готовий до заселення.`);
      },
      error: error => this.fail(error)
    });
  }

  startRejectInspection(task: HousekeepingTaskResponse): void {
    this.rejectingTaskId.set(task.id);
    this.rejectReason.set('');
    this.inspectNotes.set('');
  }

  submitRejectInspection(task: HousekeepingTaskResponse): void {
    const reason = this.rejectReason().trim();
    if (!reason) {
      this.error.set('Вкажіть причину повернення на повторне прибирання.');
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.housekeepingApi.inspectTask(task.id, {
      approved: false,
      rejectionReason: reason,
      inspectionNotes: this.inspectNotes().trim() || null
    }).subscribe({
      next: updated => {
        this.rejectingTaskId.set(null);
        this.rejectReason.set('');
        this.inspectNotes.set('');
        this.applyUpdatedTask(updated, `Номер ${updated.roomNumber} повернуто на повторне прибирання.`);
      },
      error: error => this.fail(error)
    });
  }

  roomStatusChanged(room: RoomResponse, status: RoomStatus): void {
    if (room.status === status) return;
    this.saving.set(true);
    this.error.set('');
    this.roomApi.updateRoomStatus(room.id, { status }).subscribe({
      next: updated => {
        this.rooms.update(rooms => rooms.map(item => item.id === updated.id ? updated : item));
        this.saving.set(false);
        this.notice.set(`Статус номера ${updated.roomNumber} оновлено.`);
        this.refreshDashboardAndStaff();
      },
      error: error => this.fail(error)
    });
  }

  roomStatusLabel(status: RoomStatus): string {
    const labels: Record<RoomStatus, string> = {
      [RoomStatus.AVAILABLE]: 'Доступний',
      [RoomStatus.OCCUPIED]: 'Зайнятий',
      [RoomStatus.CLEANING]: 'Прибирається',
      [RoomStatus.DIRTY]: 'Потребує прибирання'
    };
    return labels[status] ?? status;
  }

  // Repairs (preserved)
  repairFor(roomId: number): RoomUnavailabilityResponse | null {
    return this.repairs().find(repair => repair.roomId === roomId && repair.completedAt === null) ?? null;
  }

  toggleRepairRoom(roomId: number, checked: boolean): void {
    this.repairRoomIds.update(ids => checked ? [...new Set([...ids, roomId])] : ids.filter(id => id !== roomId));
  }

  createRepair(): void {
    const hotelId = this.hotelId();
    const selectedIds = this.repairRoomIds();
    const startAt = this.repairStartAt();
    const endAt = this.repairEndAt();
    if (!hotelId || !selectedIds.length || !this.repairReason.trim() || !startAt || !endAt) {
      this.error.set('Оберіть номер(и), період і вкажіть причину ремонту.');
      return;
    }
    if (endAt <= startAt) {
      this.error.set('Закінчення ремонту має бути пізніше початку.');
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.repairApi.createBatch({
      hotelId,
      roomIds: selectedIds,
      status: this.repairStatus,
      startAt: `${startAt}:00`,
      endAt: `${endAt}:00`,
      reason: this.repairReason.trim()
    }).subscribe({
      next: created => {
        this.repairRoomIds.set([]);
        this.repairReason = '';
        this.repairs.update(items => [...created, ...items]);
        this.saving.set(false);
        this.notice.set(`Створено ремонтів: ${created.length}.`);
        this.loadAll(true);
      },
      error: error => this.fail(error)
    });
  }

  finishRepair(repair: RoomUnavailabilityResponse): void {
    if (repair.completedAt || !confirm(`Завершити ремонт кімнати ${repair.roomNumber} зараз?`)) return;
    this.saving.set(true);
    this.repairApi.finishEarly(repair.id).subscribe({
      next: updated => {
        this.repairs.update(items => items.map(item => item.id === updated.id ? updated : item));
        this.saving.set(false);
        this.notice.set(`Ремонт кімнати ${updated.roomNumber} завершено.`);
        this.loadAll(true);
      },
      error: error => this.fail(error)
    });
  }

  startEditRepair(repair: RoomUnavailabilityResponse): void {
    if (repair.completedAt) return;
    this.editingRepairId.set(repair.id);
    this.editingRepairStartAt.set(repair.startAt.slice(0, 16));
    this.editingRepairEndAt.set(repair.endAt.slice(0, 16));
    this.editingRepairReason = repair.reason;
    this.error.set('');
  }

  cancelEditRepair(): void {
    this.editingRepairId.set(null);
    this.editingRepairStartAt.set('');
    this.editingRepairEndAt.set('');
    this.editingRepairReason = '';
  }

  saveRepairEdit(repair: RoomUnavailabilityResponse): void {
    const startAt = this.editingRepairStartAt();
    const endAt = this.editingRepairEndAt();
    const reason = this.editingRepairReason.trim();
    if (!startAt || !endAt || !reason) {
      this.error.set('Вкажіть період і коментар ремонту.');
      return;
    }
    if (endAt <= startAt) {
      this.error.set('Закінчення ремонту має бути пізніше початку.');
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.repairApi.update(repair.id, { startAt: `${startAt}:00`, endAt: `${endAt}:00`, reason }).subscribe({
      next: updated => {
        this.repairs.update(items => items.map(item => item.id === updated.id ? updated : item));
        this.cancelEditRepair();
        this.saving.set(false);
        this.notice.set(`Ремонт кімнати ${updated.roomNumber} оновлено.`);
        this.loadAll(true);
      },
      error: error => this.fail(error)
    });
  }

  printPlan(): void {
    window.print();
  }

  taskTypeLabel(type: HousekeepingTaskType): string {
    const labels: Record<HousekeepingTaskType, string> = {
      [HousekeepingTaskType.TURNOVER]: 'Виїзд + заїзд',
      [HousekeepingTaskType.CHECKOUT]: 'Після виїзду',
      [HousekeepingTaskType.ARRIVAL]: 'До заїзду',
      [HousekeepingTaskType.VACANT_DIRTY]: 'Вільний брудний',
      [HousekeepingTaskType.STAYOVER]: 'Проживання'
    };
    return labels[type];
  }

  taskStatusLabel(status: HousekeepingTaskStatus): string {
    const labels: Record<HousekeepingTaskStatus, string> = {
      [HousekeepingTaskStatus.PENDING]: 'Очікує',
      [HousekeepingTaskStatus.IN_PROGRESS]: 'Прибирається',
      [HousekeepingTaskStatus.CLEANED]: 'На перевірці',
      [HousekeepingTaskStatus.INSPECTED]: 'Перевірено',
      [HousekeepingTaskStatus.SKIPPED]: 'Пропущено'
    };
    return labels[status];
  }

  logEventLabel(eventType: string): string {
    const map: Record<string, string> = {
      TASK_CREATED: 'Створено завдання',
      STAFF_ASSIGNED: 'Призначено працівника',
      STAFF_REASSIGNED: 'Перепризначено працівника',
      CLEANING_STARTED: 'Початок прибирання',
      CLEANING_COMPLETED: 'Прибирання завершено',
      INSPECTION_APPROVED: 'Якість підтверджено',
      INSPECTION_REJECTED: 'Відхилено перевірку',
      REWORK_STARTED: 'Повторне прибирання',
      PRIORITY_CHANGED: 'Зміна пріоритету',
      NOTES_CHANGED: 'Зміна примітки',
      CHECKLIST_UPDATED: 'Оновлено чек-лист',
      TASK_SKIPPED: 'Пропущено завдання'
    };
    return map[eventType] ?? eventType;
  }

  guestLabel(task: HousekeepingTaskResponse): string {
    if (task.taskType === HousekeepingTaskType.TURNOVER) {
      return [task.departureGuest, task.arrivalGuest].filter(Boolean).join(' → ') || '—';
    }
    return task.arrivalGuest ?? task.departureGuest ?? '—';
  }

  bookingSchedule(task: HousekeepingTaskResponse): string {
    const checkout = task.checkOutAt?.slice(11, 16);
    const checkin = task.checkInAt?.slice(11, 16);
    if (task.taskType === HousekeepingTaskType.TURNOVER) return `Виїзд ${checkout ?? '—'} · заїзд ${checkin ?? '—'}`;
    if (task.taskType === HousekeepingTaskType.CHECKOUT) return checkout ? `Виїзд ${checkout}` : '';
    if (task.taskType === HousekeepingTaskType.ARRIVAL) return checkin ? `Заїзд ${checkin}` : '';
    return '';
  }

  private applyUpdatedTask(updated: HousekeepingTaskResponse, noticeMsg: string): void {
    this.plan.update(current => current ? { ...current, tasks: current.tasks.map(t => t.id === updated.id ? updated : t) } : current);
    this.rooms.update(rooms => rooms.map(r => r.id === updated.roomId ? { ...r, status: updated.roomStatus, clean: updated.roomClean } : r));
    this.saving.set(false);
    this.notice.set(noticeMsg);
    this.refreshDashboardAndStaff();
    if (this.selectedTaskId() === updated.id) {
      this.housekeepingApi.getTaskLogs(updated.id).subscribe({ next: list => this.taskLogs.set(list ?? []) });
    }
  }

  private refreshDashboardAndStaff(): void {
    const hotelId = this.hotelId();
    if (!hotelId) return;
    this.housekeepingApi.getDashboard(hotelId, this.date()).subscribe({ next: d => this.dashboard.set(d) });
    this.housekeepingApi.getStaff(hotelId, this.date()).subscribe({ next: s => this.staff.set(s ?? []) });
  }

  private loadLogs(hotelId: number): void {
    this.housekeepingApi.getHotelLogs(hotelId).subscribe({
      next: list => this.logs.set(list ?? []),
      error: () => this.logs.set([])
    });
  }

  private clearHotelData(): void {
    this.rooms.set([]);
    this.reservations.set([]);
    this.repairs.set([]);
    this.plan.set(null);
    this.dashboard.set(null);
    this.staff.set([]);
    this.logs.set([]);
    this.selectedTaskId.set(null);
    this.repairRoomIds.set([]);
    this.error.set('');
    this.notice.set('');
    this.loading.set(false);
    this.dayRequestVersion++;
  }

  private fail(error: unknown): void {
    this.error.set(apiErrorMessage(error, 'Не вдалося виконати операцію. Перевірте дані та доступ до сервера.'));
    this.loading.set(false);
    this.saving.set(false);
  }

  private localDate(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  private addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  }
}

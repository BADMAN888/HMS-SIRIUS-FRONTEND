import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, Input, OnChanges, OnInit, signal, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GroupAccrualItem, GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { FolioResponse } from '../../../../core/models/billing/folio-response.model';
import { GroupBookingService } from '../../../../core/services/group-booking.service';

export interface RoomAccrualGroup {
  reservationId: number | null;
  roomNumber: string;
  guestName: string;
  items: GroupAccrualItem[];
}

@Component({
  selector: 'app-accrual-transfer-tab',
  standalone: true,
  imports: [FormsModule, CurrencyPipe, DatePipe],
  templateUrl: './accrual-transfer-tab.html',
  styleUrl: './accrual-transfer-tab.scss'
})
export class AccrualTransferTab implements OnInit, OnChanges {
  @Input() group: GroupBookingDetails | null = null;

  private readonly groupsApi = inject(GroupBookingService);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  readonly accruals = signal<GroupAccrualItem[]>([]);
  readonly folios = signal<FolioResponse[]>([]);
  readonly selectedFolioId = signal<number | null>(null);

  readonly selectedAccrualIds = signal<Set<number>>(new Set());
  readonly transferableAccruals = computed(() => this.accruals().filter(item => item.active));

  // Filter
  readonly filterStatus = signal<'all' | 'guest' | 'group'>('all');
  searchQuery = '';

  ngOnInit(): void {
    if (this.group) {
      this.loadData();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['group'] && this.group) {
      this.selectedFolioId.set(null);
      this.selectedAccrualIds.set(new Set());
      this.loadData();
    }
  }

  loadData(): void {
    if (!this.group) return;
    this.loading.set(true);
    this.error.set('');

    const groupId = this.group.group.id;
    this.groupsApi.getGroupFolios(groupId).subscribe({
      next: folios => {
        const openFolios = folios.filter(folio => folio.status === 'OPEN');
        this.folios.set(openFolios);
        if (!openFolios.some(folio => folio.id === this.selectedFolioId())) {
          this.selectedFolioId.set(openFolios[0]?.id ?? null);
        }
      },
      error: err => this.error.set(err?.error?.message || err?.message || 'Помилка завантаження рахунків')
    });

    this.groupsApi.getGroupAccruals(groupId).subscribe({
      next: items => {
        this.accruals.set(items);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(err?.error?.message || err?.message || 'Помилка завантаження нарахувань');
      }
    });
  }

  readonly filteredAccruals = computed(() => {
    const list = this.transferableAccruals();
    const status = this.filterStatus();
    const query = this.searchQuery.trim().toLowerCase();

    return list.filter(item => {
      if (status === 'guest' && item.isGroupFolio) return false;
      if (status === 'group' && !item.isGroupFolio) return false;
      if (query) {
        const matchName = item.name.toLowerCase().includes(query);
        const matchRoom = item.roomNumber.toLowerCase().includes(query);
        const matchGuest = item.guestName.toLowerCase().includes(query);
        return matchName || matchRoom || matchGuest;
      }
      return true;
    });
  });

  readonly roomGroups = computed<RoomAccrualGroup[]>(() => {
    const items = this.filteredAccruals();
    const map = new Map<string, RoomAccrualGroup>();

    for (const item of items) {
      const key = `${item.reservationId || 'direct'}_${item.roomNumber}`;
      if (!map.has(key)) {
        map.set(key, {
          reservationId: item.reservationId,
          roomNumber: item.roomNumber,
          guestName: item.guestName,
          items: []
        });
      }
      map.get(key)!.items.push(item);
    }

    return Array.from(map.values());
  });

  readonly selectedCount = computed(() => this.selectedAccrualIds().size);

  readonly selectedTotal = computed(() => {
    const ids = this.selectedAccrualIds();
    return this.accruals()
      .filter(a => ids.has(a.id))
      .reduce((sum, a) => sum + Number(a.amount || 0), 0);
  });

  readonly hasGuestSelected = computed(() => {
    const ids = this.selectedAccrualIds();
    return this.accruals().some(a => ids.has(a.id) && !a.isGroupFolio);
  });

  readonly hasGroupSelected = computed(() => {
    const ids = this.selectedAccrualIds();
    return this.accruals().some(a => ids.has(a.id) && a.isGroupFolio);
  });

  toggleAccrual(id: number): void {
    const current = new Set(this.selectedAccrualIds());
    if (current.has(id)) {
      current.delete(id);
    } else {
      current.add(id);
    }
    this.selectedAccrualIds.set(current);
  }

  isAccrualSelected(id: number): boolean {
    return this.selectedAccrualIds().has(id);
  }

  isRoomGroupSelected(group: RoomAccrualGroup): boolean {
    if (!group.items.length) return false;
    const current = this.selectedAccrualIds();
    return group.items.every(item => current.has(item.id));
  }

  toggleRoomGroup(group: RoomAccrualGroup): void {
    const current = new Set(this.selectedAccrualIds());
    const allSelected = this.isRoomGroupSelected(group);

    for (const item of group.items) {
      if (allSelected) {
        current.delete(item.id);
      } else {
        current.add(item.id);
      }
    }
    this.selectedAccrualIds.set(current);
  }

  selectScenarioAll(): void {
    const ids = new Set<number>();
    for (const a of this.transferableAccruals()) {
      ids.add(a.id);
    }
    this.selectedAccrualIds.set(ids);
    this.notice.set(`Сценарій: обрано всі нарахування (${ids.size})`);
  }

  selectScenarioPrimary(): void {
    const ids = new Set<number>();
    for (const a of this.transferableAccruals()) {
      if (a.isAccommodation || a.isTouristTax) {
        ids.add(a.id);
      }
    }
    this.selectedAccrualIds.set(ids);
    this.notice.set(`Сценарій: обрано проживання (RO/BB) та туристичний збір (${ids.size})`);
  }

  selectScenarioPrimaryAndMinibar(): void {
    const ids = new Set<number>();
    for (const a of this.transferableAccruals()) {
      if (a.isAccommodation || a.isTouristTax || a.isMinibar) {
        ids.add(a.id);
      }
    }
    this.selectedAccrualIds.set(ids);
    this.notice.set(`Сценарій: обрано проживання, турзбір та мінібар (${ids.size})`);
  }

  clearSelection(): void {
    this.selectedAccrualIds.set(new Set());
    this.notice.set('');
  }

  transferToGroup(): void {
    if (!this.group || this.selectedCount() === 0) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');

    const accrualIds = Array.from(this.selectedAccrualIds());
    const targetFolioId = this.selectedFolioId();

    this.groupsApi.transferAccruals(this.group.group.id, {
      accrualIds,
      targetFolioId,
      returnToGuest: false
    }).subscribe({
      next: updatedDetails => {
        this.saving.set(false);
        this.selectedAccrualIds.set(new Set());
        this.notice.set(`Успішно перенесено ${accrualIds.length} нарахувань на рахунок групи.`);
        if (this.group) {
          this.group.group = updatedDetails.group;
        }
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || err?.message || 'Помилка при перенесенні нарахувань');
      }
    });
  }

  returnToGuest(): void {
    if (!this.group || this.selectedCount() === 0) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');

    const accrualIds = Array.from(this.selectedAccrualIds());

    this.groupsApi.transferAccruals(this.group.group.id, {
      accrualIds,
      returnToGuest: true
    }).subscribe({
      next: updatedDetails => {
        this.saving.set(false);
        this.selectedAccrualIds.set(new Set());
        this.notice.set(`Успішно повернуто ${accrualIds.length} нарахувань на індивідуальні рахунки гостей.`);
        if (this.group) {
          this.group.group = updatedDetails.group;
        }
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || err?.message || 'Помилка при поверненні нарахувань');
      }
    });
  }
}

import { CurrencyPipe } from '@angular/common';
import { Component, computed, EventEmitter, inject, Input, OnChanges, Output, signal, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';

import { AccrualRequest } from '../../../../core/models/billing/accrual-request.model';
import { AccrualResponse } from '../../../../core/models/billing/accrual-response.model';
import { FacilityResponse } from '../../../../core/models/billing/facility-response.model';
import { FolioResponse } from '../../../../core/models/billing/folio-response.model';
import { FolioStatus } from '../../../../core/models/enums/folio-status.enum';
import { GroupAccrualItem, GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { AccrualService } from '../../../../core/services/accrual.service';
import { FacilityPriceService } from '../../../../core/services/facility-price.service';
import { FacilityService } from '../../../../core/services/facility.service';
import { GroupBookingService } from '../../../../core/services/group-booking.service';
import { AccrualBillingPanels } from '../../../reservation-details/tabs/accrual-tab/accrual-billing-panels';

@Component({
  selector: 'app-accruals-tab',
  standalone: true,
  imports: [FormsModule, CurrencyPipe, AccrualBillingPanels],
  templateUrl: './accruals-tab.html',
  styleUrl: './accruals-tab.scss'
})
export class AccrualsTab implements OnChanges {
  @Input() group: GroupBookingDetails | null = null;
  @Output() readonly viewFolio = new EventEmitter<number>();

  private readonly groupsApi = inject(GroupBookingService);
  private readonly facilityService = inject(FacilityService);
  private readonly facilityPriceService = inject(FacilityPriceService);
  private readonly accrualService = inject(AccrualService);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly priceError = signal('');
  readonly unassignedError = signal('');

  readonly folios = signal<FolioResponse[]>([]);
  readonly groupAccruals = signal<GroupAccrualItem[]>([]);
  readonly facilities = signal<FacilityResponse[]>([]);
  readonly selectedFacilityId = signal<number | null>(null);
  readonly facilityPrice = signal<number | null>(null);
  readonly priceLoading = signal(false);
  readonly selectedFolioId = signal<number | null>(null);
  readonly selectedAccrualIds = signal<number[]>([]);
  readonly folioFormOpen = signal(false);

  quantity = 1;
  serviceDate = this.getLocalDate();

  readonly selectedFacility = computed(() =>
    this.facilities().find(facility => facility.id === this.selectedFacilityId()) ?? null
  );
  readonly openFolios = computed(() => this.folios().filter(folio => folio.status === FolioStatus.OPEN));
  readonly closedFolios = computed(() => this.folios().filter(folio => folio.status === FolioStatus.CLOSED));
  readonly selectedFolio = computed(() =>
    this.openFolios().find(folio => folio.id === this.selectedFolioId()) ?? this.openFolios()[0] ?? null
  );
  readonly accruals = computed(() => this.groupAccruals().filter(accrual => accrual.active && accrual.folioId === null));
  readonly cancelledAccruals = computed(() => this.groupAccruals().filter(accrual => !accrual.active));
  readonly selectableAccrualIds = computed(() => this.accruals().map(accrual => accrual.id));
  readonly selectedAccruals = computed(() => {
    const ids = new Set(this.selectedAccrualIds());
    return this.accruals().filter(accrual => ids.has(accrual.id));
  });
  readonly selectedAccrualTotal = computed(() =>
    this.selectedAccruals().reduce((sum, accrual) => sum + Number(accrual.amount ?? 0), 0)
  );
  readonly allAccrualsSelected = computed(() =>
    this.selectableAccrualIds().length > 0 &&
    this.selectableAccrualIds().every(id => this.selectedAccrualIds().includes(id))
  );
  readonly estimatedTotal = computed(() => Number(this.facilityPrice() ?? 0) * Number(this.quantity || 0));
  readonly totalAmount = computed(() =>
    this.folios().reduce((total, folio) => total + Number(folio.totalAmount ?? 0), 0) +
    this.accruals().reduce((total, accrual) => total + Number(accrual.amount ?? 0), 0)
  );
  readonly paidAmount = computed(() =>
    this.folios().reduce((total, folio) => total + Number(folio.paidAmount ?? 0), 0)
  );
  readonly balance = computed(() =>
    this.folios().reduce((total, folio) => total + Number(folio.balance ?? 0), 0)
  );

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['group'] || !this.group) return;
    this.selectedFolioId.set(null);
    this.selectedAccrualIds.set([]);
    this.loadData();
  }

  loadData(): void {
    const group = this.group;
    if (!group) return;

    this.loading.set(true);
    this.error.set('');
    this.unassignedError.set('');
    const hotelId = group.group.hotelId;

    forkJoin({
      folios: this.groupsApi.getGroupFolios(group.group.id),
      accruals: this.groupsApi.getGroupAccruals(group.group.id),
      facilities: hotelId
        ? this.facilityService.getActiveByHotelId(hotelId).pipe(catchError(() => of([] as FacilityResponse[])))
        : of([] as FacilityResponse[])
    }).subscribe({
      next: ({ folios, accruals, facilities }) => {
        this.folios.set(folios ?? []);
        this.groupAccruals.set(accruals ?? []);
        this.facilities.set(facilities ?? []);
        if (!this.openFolios().some(folio => folio.id === this.selectedFolioId())) {
          this.selectedFolioId.set(this.openFolios()[0]?.id ?? null);
        }
        this.selectedAccrualIds.set(this.selectedAccrualIds().filter(id =>
          accruals.some(accrual => accrual.id === id && accrual.active && accrual.folioId === null)
        ));
        if (!this.selectedFacilityId() && this.facilities().length) {
          this.selectedFacilityId.set(this.facilities()[0].id);
        }
        this.loading.set(false);
        this.loadPrice();
      },
      error: err => {
        this.loading.set(false);
        this.error.set(err?.error?.message || 'Не вдалося завантажити нарахування та рахунки групи.');
      }
    });
  }

  selectFacility(id: number | null): void {
    this.selectedFacilityId.set(id);
    this.loadPrice();
  }

  onServiceDateChange(value: string): void {
    this.serviceDate = value;
    this.loadPrice();
  }

  private loadPrice(): void {
    const facilityId = this.selectedFacilityId();
    if (!facilityId || !this.serviceDate) {
      this.facilityPrice.set(null);
      return;
    }
    this.priceLoading.set(true);
    this.priceError.set('');
    this.facilityPriceService.getPriceForDate(facilityId, this.serviceDate).subscribe({
      next: result => {
        this.facilityPrice.set(Number(result.price));
        this.priceLoading.set(false);
      },
      error: err => {
        this.facilityPrice.set(null);
        this.priceError.set(err?.error?.message || 'Для послуги немає ціни на вибрану дату.');
        this.priceLoading.set(false);
      }
    });
  }

  addAccrual(): void {
    const group = this.group;
    const facilityId = this.selectedFacilityId();
    const folio = this.selectedFolio();
    if (!group || !facilityId || !folio || this.saving()) return;
    if (!Number.isInteger(this.quantity) || this.quantity <= 0) {
      this.error.set('Кількість має бути цілим числом більше нуля.');
      return;
    }
    if (this.facilityPrice() === null || this.facilityPrice()! <= 0) {
      this.error.set('Перевірте наявність ціни для послуги на вибрану дату.');
      return;
    }

    const request: AccrualRequest = {
      facilityId,
      folioId: folio.id,
      serviceDate: this.serviceDate,
      quantity: this.quantity
    };
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.accrualService.create(request).subscribe({
      next: accrual => {
        this.success.set(`Нарахування «${accrual.name}» додано до рахунку №${folio.id}.`);
        this.quantity = 1;
        this.saving.set(false);
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося створити нарахування.');
      }
    });
  }

  isAccrualSelected(id: number): boolean {
    return this.selectedAccrualIds().includes(id);
  }

  toggleAccrualSelection(id: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const current = new Set(this.selectedAccrualIds());
    if (checked) current.add(id);
    else current.delete(id);
    this.selectedAccrualIds.set([...current]);
  }

  toggleAllAccrualSelection(event: Event): void {
    this.selectedAccrualIds.set((event.target as HTMLInputElement).checked ? this.selectableAccrualIds() : []);
  }

  attachSelectedAccrualsToFolio(): void {
    const groupId = this.group?.group.id;
    const folio = this.selectedFolio();
    const ids = this.selectedAccrualIds();
    if (!groupId || !folio || !ids.length || this.saving()) return;
    this.runTransfer(ids, folio.id, `Вибрані нарахування додано до рахунку №${folio.id}.`);
  }

  openFolioForm(): void {
    const groupId = this.group?.group.id;
    const ids = this.selectedAccrualIds();
    if (!groupId || !ids.length || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.groupsApi.createGroupFolio(groupId).subscribe({
      next: folio => this.groupsApi.transferAccruals(groupId, {
        accrualIds: ids,
        targetFolioId: folio.id,
        returnToGuest: false
      }).subscribe({
        next: () => {
          this.saving.set(false);
          this.selectedAccrualIds.set([]);
          this.selectedFolioId.set(folio.id);
          this.success.set(`Створено відкритий рахунок №${folio.id} і перенесено ${ids.length} нарахувань.`);
          this.loadData();
        },
        error: err => {
          this.saving.set(false);
          this.error.set(err?.error?.message || `Рахунок №${folio.id} створено, але нарахування не перенесено.`);
          this.loadData();
        }
      }),
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося створити рахунок групи.');
      }
    });
  }

  private runTransfer(ids: number[], targetFolioId: number, message: string): void {
    const groupId = this.group?.group.id;
    if (!groupId) return;
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.groupsApi.transferAccruals(groupId, { accrualIds: ids, targetFolioId, returnToGuest: false }).subscribe({
      next: () => {
        this.saving.set(false);
        this.selectedAccrualIds.set([]);
        this.success.set(message);
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося перенести нарахування.');
      }
    });
  }

  cancelAccrual(accrual: AccrualResponse): void {
    if (!confirm(`Анульовати нарахування «${accrual.name}» на суму ${accrual.amount} ₴?`)) return;
    this.saving.set(true);
    this.accrualService.delete(accrual.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.success.set(`Нарахування «${accrual.name}» анульовано.`);
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося анулювати нарахування.');
      }
    });
  }

  reactivateAccrual(accrual: AccrualResponse): void {
    this.saving.set(true);
    this.accrualService.reactivate(accrual.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.success.set(`Нарахування «${accrual.name}» відновлено.`);
        this.loadData();
      },
      error: err => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Не вдалося відновити нарахування.');
      }
    });
  }

  openFolioDetails(folio: FolioResponse): void {
    this.viewFolio.emit(folio.id);
  }

  folioAccruals(folio: FolioResponse): AccrualResponse[] {
    return (folio.accruals ?? []).filter(accrual => accrual.active);
  }

  trackAccrual(_: number, accrual: AccrualResponse): number { return accrual.id; }
  trackFolio(_: number, folio: FolioResponse): number { return folio.id; }

  private getLocalDate(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
  }
}

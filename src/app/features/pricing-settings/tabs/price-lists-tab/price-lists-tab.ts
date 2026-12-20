import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { HotelContextService } from '../../../../core/services/hotel-context.service';
import { PriceListService } from '../../../../core/services/price-list.service';
import { FacilityService } from '../../../../core/services/facility.service';
import { FacilityResponse } from '../../../../core/models/billing/facility-response.model';
import {
  ClonePriceListRequest,
  PriceListItemRequest,
  PriceListRequest,
  PriceListResponse
} from '../../../../core/models/billing/price-list.model';
import { apiErrorMessage } from '../../../../core/utils/api-error-message';

interface EditablePriceItem {
  facilityId: number;
  facilityName: string;
  facilityUnit: string;
  price: number;
}

@Component({
  selector: 'app-price-lists-tab',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './price-lists-tab.html',
  styleUrl: './price-lists-tab.scss'
})
export class PriceListsTab {
  private readonly hotelContext = inject(HotelContextService);
  private readonly priceListApi = inject(PriceListService);
  private readonly facilityApi = inject(FacilityService);

  readonly priceLists = signal<PriceListResponse[]>([]);
  readonly facilities = signal<FacilityResponse[]>([]);
  readonly selectedPriceList = signal<PriceListResponse | null>(null);
  readonly cloningSource = signal<PriceListResponse | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly creatingNew = signal(false);

  form: PriceListRequest = this.emptyForm();
  editableItems: EditablePriceItem[] = [];
  addFacilityId = 0;
  addFacilityPrice = 0;

  cloneForm: ClonePriceListRequest = { name: '', percentDelta: 0, fixedDelta: 0, roundTo: null };

  availableFacilities(): FacilityResponse[] {
    const usedIds = new Set(this.editableItems.map(i => i.facilityId));
    return this.facilities().filter(f => f.active && !usedIds.has(f.id));
  }

  private lastHotelId: number | null = null;

  constructor() {
    effect(() => {
      if (!this.hotelContext.ready()) return;
      const hotelId = this.hotelContext.selectedHotelId();
      if (hotelId === this.lastHotelId) return;
      this.lastHotelId = hotelId;
      this.resetSelection();
      if (hotelId) {
        this.loadAll(hotelId);
      } else {
        this.priceLists.set([]);
        this.facilities.set([]);
      }
    });
  }

  private emptyForm(): PriceListRequest {
    return {
      hotelId: this.hotelContext.selectedHotelId() ?? 0,
      name: '',
      description: '',
      currency: 'UAH',
      active: true
    };
  }

  private resetSelection(): void {
    this.selectedPriceList.set(null);
    this.cloningSource.set(null);
    this.creatingNew.set(false);
    this.form = this.emptyForm();
    this.editableItems = [];
    this.error.set('');
    this.notice.set('');
  }

  loadAll(hotelId: number, selectId?: number): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      lists: this.priceListApi.getAllByHotel(hotelId),
      facilities: this.facilityApi.getAllByHotelId(hotelId)
    }).subscribe({
      next: res => {
        this.priceLists.set(res.lists ?? []);
        this.facilities.set((res.facilities ?? []).sort((a, b) => a.name.localeCompare(b.name, 'uk')));
        this.loading.set(false);
        const storedId = Number(sessionStorage.getItem(`hms.priceLists.last.${hotelId}`) ?? 0);
        const targetId = selectId ?? this.selectedPriceList()?.id ?? (storedId || undefined);
        const lists = res.lists ?? [];
        const found = targetId ? lists.find(pl => pl.id === targetId) : undefined;
        const toSelect = found ?? lists[0];
        if (toSelect) this.selectPriceList(toSelect, false);
      },
      error: e => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося завантажити прайскуранти.'));
      }
    });
  }

  startNew(): void {
    this.cloningSource.set(null);
    this.selectedPriceList.set(null);
    this.creatingNew.set(true);
    this.form = this.emptyForm();
    this.editableItems = [];
    this.error.set('');
    this.notice.set('');
  }

  selectPriceList(pl: PriceListResponse, clearMessages = true): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (hotelId) sessionStorage.setItem(`hms.priceLists.last.${hotelId}`, String(pl.id));
    this.cloningSource.set(null);
    this.creatingNew.set(false);
    this.selectedPriceList.set(pl);
    this.form = {
      hotelId: pl.hotelId,
      name: pl.name,
      description: pl.description ?? '',
      currency: pl.currency,
      active: pl.active
    };
    this.editableItems = (pl.items ?? []).map(item => ({
      facilityId: item.facilityId,
      facilityName: item.facilityName,
      facilityUnit: item.facilityUnit,
      price: item.price
    }));
    this.addFacilityId = 0;
    this.addFacilityPrice = 0;
    if (clearMessages) {
      this.error.set('');
      this.notice.set('');
    }
  }

  savePriceListMeta(): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (!hotelId) return;

    const name = this.form.name.trim();
    const currency = this.form.currency.trim().toUpperCase();
    if (!name || !/^[A-Z]{3}$/.test(currency)) {
      this.error.set('Вкажіть назву та 3-літерний код валюти.');
      return;
    }

    const req: PriceListRequest = {
      ...this.form,
      hotelId,
      name,
      currency,
      description: this.form.description?.trim() ?? ''
    };

    const current = this.selectedPriceList();
    const op = current
      ? this.priceListApi.update(current.id, req)
      : this.priceListApi.create(req);

    this.saving.set(true);
    this.error.set('');
    this.notice.set('');

    op.subscribe({
      next: saved => {
        this.saving.set(false);
        this.creatingNew.set(false);
        this.loadAll(hotelId, saved.id);
        this.notice.set(current ? `Прайскурант «${saved.name}» оновлено.` : `Прайскурант «${saved.name}» створено.`);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося зберегти прайскурант.'));
      }
    });
  }

  addServiceRow(): void {
    if (!this.addFacilityId || this.addFacilityPrice < 0) return;
    const f = this.facilities().find(x => x.id === this.addFacilityId);
    if (!f) return;
    this.editableItems = [
      ...this.editableItems,
      {
        facilityId: f.id,
        facilityName: f.name,
        facilityUnit: f.unit,
        price: Number(this.addFacilityPrice) || 0
      }
    ];
    this.addFacilityId = 0;
    this.addFacilityPrice = 0;
  }

  removeServiceRow(facilityId: number): void {
    const pl = this.selectedPriceList();
    if (!pl) return;
    const existsOnServer = (pl.items ?? []).some(i => i.facilityId === facilityId);
    if (!existsOnServer) {
      this.editableItems = this.editableItems.filter(i => i.facilityId !== facilityId);
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.priceListApi.removeItem(pl.id, facilityId).subscribe({
      next: () => {
        this.saving.set(false);
        this.editableItems = this.editableItems.filter(i => i.facilityId !== facilityId);
        const hotelId = this.hotelContext.selectedHotelId();
        if (hotelId) this.loadAll(hotelId, pl.id);
        this.notice.set('Послугу прибрано з прайскуранта.');
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося прибрати послугу.'));
      }
    });
  }

  saveAllPrices(): void {
    const pl = this.selectedPriceList();
    const hotelId = this.hotelContext.selectedHotelId();
    if (!pl || !hotelId) return;

    const items: PriceListItemRequest[] = this.editableItems.map(item => ({
      facilityId: item.facilityId,
      price: Math.max(0, Number(item.price) || 0)
    }));

    this.saving.set(true);
    this.error.set('');
    this.notice.set('');

    this.priceListApi.bulkUpdateItems(pl.id, { items }).subscribe({
      next: updated => {
        this.saving.set(false);
        this.loadAll(hotelId, updated.id);
        this.notice.set(`Ціни у прайскуранті «${updated.name}» збережено.`);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося зберегти ціни прайскуранта.'));
      }
    });
  }

  openClone(pl: PriceListResponse, event?: Event): void {
    event?.stopPropagation();
    this.selectedPriceList.set(null);
    this.creatingNew.set(false);
    this.cloningSource.set(pl);
    this.cloneForm = {
      name: `${pl.name} (копія)`,
      percentDelta: 0,
      fixedDelta: 0,
      roundTo: null
    };
    this.error.set('');
    this.notice.set('');
  }

  submitClone(): void {
    const src = this.cloningSource();
    const hotelId = this.hotelContext.selectedHotelId();
    if (!src || !hotelId || !this.cloneForm.name.trim()) return;

    this.saving.set(true);
    this.error.set('');
    this.notice.set('');

    this.priceListApi.clone(src.id, {
      ...this.cloneForm,
      name: this.cloneForm.name.trim()
    }).subscribe({
      next: cloned => {
        this.saving.set(false);
        this.cloningSource.set(null);
        this.loadAll(hotelId, cloned.id);
        this.notice.set(`Створено копію «${cloned.name}». Тепер можете змінити потрібні ціни.`);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося скопіювати прайскурант.'));
      }
    });
  }

  deactivate(pl: PriceListResponse): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (!hotelId || !confirm(`Деактивувати прайскурант «${pl.name}»?`)) return;
    this.saving.set(true);
    this.error.set('');
    this.priceListApi.deactivate(pl.id).subscribe({
      next: () => {
        this.saving.set(false);
        if (this.selectedPriceList()?.id === pl.id) this.resetSelection();
        this.loadAll(hotelId);
        this.notice.set(`Прайскурант «${pl.name}» деактивовано.`);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося деактивувати прайскурант.'));
      }
    });
  }
}

import { Directive, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { HotelContextService } from '../../../core/services/hotel-context.service';
import { TaxRateService } from '../../../core/services/tax-rate.service';
import { FacilityService } from '../../../core/services/facility.service';
import { LegalEntityService } from '../../../core/services/legal-entity.service';
import { TaxRateRequest, TaxRateResponse } from '../../../core/models/billing/tax-rate.model';
import { FacilityResponse } from '../../../core/models/billing/facility-response.model';
import { LegalEntityResponse } from '../../../core/models/legal-entity-response.model';
import { TaxBaseType, TaxCalculationMethod, TaxType } from '../../../core/models/enums/tax-type.enum';
import { FacilityType } from '../../../core/models/enums/facility-type.enum';
import { apiErrorMessage } from '../../../core/utils/api-error-message';

const TAX_TYPE_LABELS: Record<TaxType, string> = {
  [TaxType.VAT]: 'ПДВ',
  [TaxType.EXCISE]: 'Акцизний податок',
  [TaxType.TOURIST_TAX]: 'Туристичний збір',
  [TaxType.OTHER]: 'Інший податок'
};

const METHOD_LABELS: Record<TaxCalculationMethod, string> = {
  [TaxCalculationMethod.PERCENTAGE]: 'Відсоток (%)',
  [TaxCalculationMethod.FIXED_PER_UNIT]: 'Фіксована сума на одиницю'
};

const BASE_LABELS: Record<TaxBaseType, string> = {
  [TaxBaseType.NET_PRICE]: 'Чиста сума (стандартно для ПДВ)',
  [TaxBaseType.PRICE_WITH_VAT]: 'Ціна з ПДВ (роздрібний акциз)'
};

@Directive()
export abstract class AccountingSettingsBase {
  readonly section = inject(ActivatedRoute).snapshot.data['section'] as string;
  private readonly hotelContext = inject(HotelContextService);
  private readonly taxRateApi = inject(TaxRateService);
  private readonly facilityApi = inject(FacilityService);
  private readonly legalEntityApi = inject(LegalEntityService);

  readonly taxRates = signal<TaxRateResponse[]>([]);
  readonly facilities = signal<FacilityResponse[]>([]);
  readonly legalEntities = signal<LegalEntityResponse[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  readonly editingTaxId = signal<number | null>(null);
  readonly selectedFacilityId = signal<number | null>(null);
  readonly selectedFacilityTaxIds = signal<number[]>([]);

  readonly taxTypes = this.section === 'tourist' ? [TaxType.TOURIST_TAX] : [TaxType.VAT, TaxType.EXCISE, TaxType.OTHER];
  readonly methods = Object.values(TaxCalculationMethod);
  readonly bases = Object.values(TaxBaseType);
  readonly taxTypeLabels = TAX_TYPE_LABELS;
  readonly methodLabels = METHOD_LABELS;
  readonly baseLabels = BASE_LABELS;

  form: TaxRateRequest = this.emptyForm();

  // Tax preview calculator state
  calcFacilityId = 0;
  calcLegalEntityId = 0;
  calcPrice = 200;
  calcQuantity = 1;

  readonly taxableFacilities = computed(() =>
    this.facilities().filter(f => f.type !== FacilityType.TAX && f.type !== FacilityType.TOURIST_TAX)
  );

  readonly visibleTaxRates = computed(() => this.taxRates().filter(t => this.section === 'tourist' ? t.taxType === TaxType.TOURIST_TAX : t.taxType !== TaxType.TOURIST_TAX));

  readonly activeTaxRates = computed(() =>
    this.taxRates().filter(t => t.active && t.taxType !== TaxType.TOURIST_TAX)
  );

  readonly selectedFacility = computed(() =>
    this.facilities().find(f => f.id === this.selectedFacilityId()) ?? null
  );

  private lastHotelId: number | null = null;

  constructor() {
    effect(() => {
      if (!this.hotelContext.ready()) return;
      const hotelId = this.hotelContext.selectedHotelId();
      if (hotelId === this.lastHotelId) return;
      this.lastHotelId = hotelId;
      this.startNewTax();
      this.selectedFacilityId.set(null);
      this.selectedFacilityTaxIds.set([]);
      if (hotelId) {
        this.loadAll(hotelId);
      } else {
        this.taxRates.set([]);
        this.facilities.set([]);
        this.legalEntities.set([]);
      }
    });
  }

  private emptyForm(): TaxRateRequest {
    return {
      hotelId: this.hotelContext.selectedHotelId() ?? 0,
      name: '',
      taxType: this.section === 'tourist' ? TaxType.TOURIST_TAX : TaxType.VAT,
      calculationMethod: TaxCalculationMethod.PERCENTAGE,
      baseType: TaxBaseType.NET_PRICE,
      rate: 20,
      inclusive: true,
      active: true
    };
  }

  loadAll(hotelId: number): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      taxRates: this.taxRateApi.getByHotelId(hotelId),
      facilities: this.section === 'services' || this.section === 'calculator'
        ? this.facilityApi.getAllByHotelId(hotelId) : of([] as FacilityResponse[]),
      legalEntities: this.section === 'calculator'
        ? this.legalEntityApi.getByHotelId(hotelId) : of([] as LegalEntityResponse[])
    }).subscribe({
      next: res => {
        if (this.hotelContext.selectedHotelId() !== hotelId) return;
        this.taxRates.set(res.taxRates ?? []);
        const sortedFacilities = [...(res.facilities ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'uk'));
        this.facilities.set(sortedFacilities);
        this.legalEntities.set(res.legalEntities ?? []);
        this.loading.set(false);
        const currentFacId = this.selectedFacilityId();
        if (currentFacId) {
          const f = sortedFacilities.find(x => x.id === currentFacId);
          if (f) this.selectedFacilityTaxIds.set((f.taxRates ?? []).filter(t => t.taxType !== TaxType.TOURIST_TAX).map(t => t.id));
        }
      },
      error: e => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося завантажити податкові дані.'));
      }
    });
  }

  onTaxTypeOrMethodChange(): void {
    if (this.form.calculationMethod === TaxCalculationMethod.FIXED_PER_UNIT) {
      this.form.baseType = TaxBaseType.NET_PRICE;
    } else if (this.form.taxType === TaxType.EXCISE) {
      this.form.baseType = TaxBaseType.PRICE_WITH_VAT;
    } else {
      this.form.baseType = TaxBaseType.NET_PRICE;
    }
  }

  startNewTax(): void {
    this.editingTaxId.set(null);
    this.form = this.emptyForm();
    this.error.set('');
    this.notice.set('');
  }

  selectTaxRate(t: TaxRateResponse): void {
    this.editingTaxId.set(t.id);
    this.form = {
      hotelId: t.hotelId,
      name: t.name,
      taxType: t.taxType,
      calculationMethod: t.calculationMethod,
      baseType: t.baseType,
      rate: t.rate,
      inclusive: t.inclusive,
      active: t.active
    };
    this.error.set('');
    this.notice.set('');
  }

  saveTaxRate(): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (!hotelId) return;
    const name = this.form.name.trim();
    if (!name) {
      this.error.set('Вкажіть назву податкової ставки.');
      return;
    }
    if (!Number.isFinite(this.form.rate) || this.form.rate < 0) {
      this.error.set('Ставка податку має бути невід’ємною.');
      return;
    }

    const req: TaxRateRequest = { ...this.form, hotelId, name, inclusive: this.section !== 'tourist' };
    const id = this.editingTaxId();
    const op = id ? this.taxRateApi.update(id, req) : this.taxRateApi.create(req);

    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    op.subscribe({
      next: saved => {
        this.saving.set(false);
        this.loadAll(hotelId);
        if (id) {
          this.selectTaxRate(saved);
          this.notice.set(`Ставку «${saved.name}» оновлено.`);
        } else {
          this.startNewTax();
          this.notice.set(`Ставку «${saved.name}» створено.`);
        }
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося зберегти податкову ставку.'));
      }
    });
  }

  toggleTaxRateActive(t: TaxRateResponse): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (!hotelId) return;
    this.saving.set(true);
    const op = t.active ? this.taxRateApi.deactivate(t.id) : this.taxRateApi.activate(t.id);
    op.subscribe({
      next: saved => {
        this.saving.set(false);
        this.loadAll(hotelId);
        this.notice.set(`Ставку «${saved.name}» ${saved.active ? 'активовано' : 'деактивовано'}.`);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося змінити статус ставки.'));
      }
    });
  }

  selectFacilityForTaxes(f: FacilityResponse): void {
    this.selectedFacilityId.set(f.id);
    this.selectedFacilityTaxIds.set((f.taxRates ?? []).filter(t => t.taxType !== TaxType.TOURIST_TAX).map(t => t.id));
    this.error.set('');
    this.notice.set('');
  }

  isTaxAssigned(taxRateId: number): boolean {
    return this.selectedFacilityTaxIds().includes(taxRateId);
  }

  toggleFacilityTax(taxRateId: number): void {
    const current = this.selectedFacilityTaxIds();
    this.selectedFacilityTaxIds.set(
      current.includes(taxRateId) ? current.filter(id => id !== taxRateId) : [...current, taxRateId]
    );
  }

  saveFacilityTaxes(): void {
    const facility = this.selectedFacility();
    const hotelId = this.hotelContext.selectedHotelId();
    if (!facility || !hotelId) return;

    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    this.facilityApi.update(facility.id, {
      hotelId,
      name: facility.name,
      description: facility.description,
      unit: facility.unit,
      active: facility.active,
      type: facility.type,
      taxStatus: facility.taxStatus,
      category: facility.category,
      taxRateIds: this.selectedFacilityTaxIds()
    }).subscribe({
      next: saved => {
        this.saving.set(false);
        this.loadAll(hotelId);
        this.notice.set(`Податки для послуги «${saved.name}» збережено.`);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося оновити податки послуги.'));
      }
    });
  }

  toggleLegalEntityFlag(le: LegalEntityResponse, field: 'vatPayer' | 'excisePayer'): void {
    const hotelId = this.hotelContext.selectedHotelId();
    if (!hotelId) return;
    this.saving.set(true);
    this.error.set('');
    this.legalEntityApi.update(le.id, {
      fullName: le.fullName,
      shortName: le.shortName,
      edrpou: le.edrpou,
      registrationDate: le.registrationDate,
      organizationalLegalForm: le.organizationalLegalForm,
      vatPayer: field === 'vatPayer' ? !le.vatPayer : le.vatPayer,
      excisePayer: field === 'excisePayer' ? !le.excisePayer : le.excisePayer
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.loadAll(hotelId);
        this.notice.set(`Податковий статус для «${le.shortName}» оновлено.`);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося оновити юридичну особу (потрібні права ADMIN).'));
      }
    });
  }

  facilityTaxSummary(f: FacilityResponse): string {
    const list = f.taxRates ?? [];
    return list.length ? list.map(t => t.name).join(', ') : 'Без податків';
  }

  rateDisplay(t: TaxRateResponse): string {
    return t.calculationMethod === TaxCalculationMethod.PERCENTAGE ? `${t.rate}%` : `${t.rate} / од.`;
  }

  previewCalculation(): { gross: number; net: number; tax: number; items: { name: string; amount: number }[] } {
    const gross = Math.round((this.calcPrice || 0) * (this.calcQuantity || 0) * 100) / 100;
    const facility = this.facilities().find(f => f.id === this.calcFacilityId);
    const le = this.legalEntities().find(x => x.id === this.calcLegalEntityId) ?? null;
    if (!facility || gross <= 0) {
      return { gross, net: gross, tax: 0, items: [] };
    }
    const applicable = (facility.taxRates ?? []).filter(r =>
      r.active && (!le || ((r.taxType !== TaxType.VAT || le.vatPayer) && (r.taxType !== TaxType.EXCISE || le.excisePayer)))
    );
    const firstPass = applicable.filter(r => r.taxType === TaxType.EXCISE || r.baseType === TaxBaseType.PRICE_WITH_VAT);
    const secondPass = applicable.filter(r => r.taxType !== TaxType.EXCISE && r.baseType !== TaxBaseType.PRICE_WITH_VAT);

    const items: { name: string; amount: number }[] = [];
    let remaining = gross;

    for (const t of firstPass) {
      if (t.calculationMethod === TaxCalculationMethod.FIXED_PER_UNIT) {
        const amt = Math.min(remaining, Math.round(t.rate * (this.calcQuantity || 0) * 100) / 100);
        remaining = Math.round((remaining - amt) * 100) / 100;
        items.push({ name: t.name, amount: amt });
      }
    }
    const firstPctSum = firstPass.filter(t => t.calculationMethod === TaxCalculationMethod.PERCENTAGE)
      .reduce((s, t) => s + t.rate, 0);
    if (firstPctSum > 0 && remaining > 0) {
      const base = remaining;
      let deducted = 0;
      for (const t of firstPass) {
        if (t.calculationMethod !== TaxCalculationMethod.PERCENTAGE) continue;
        const amt = Math.round((base * t.rate / (100 + firstPctSum)) * 100) / 100;
        deducted += amt;
        items.push({ name: t.name, amount: amt });
      }
      remaining = Math.max(0, Math.round((remaining - deducted) * 100) / 100);
    }

    for (const t of secondPass) {
      if (t.calculationMethod === TaxCalculationMethod.FIXED_PER_UNIT) {
        const amt = Math.min(remaining, Math.round(t.rate * (this.calcQuantity || 0) * 100) / 100);
        remaining = Math.round((remaining - amt) * 100) / 100;
        items.push({ name: t.name, amount: amt });
      }
    }
    const secondPctSum = secondPass.filter(t => t.calculationMethod === TaxCalculationMethod.PERCENTAGE)
      .reduce((s, t) => s + t.rate, 0);
    if (secondPctSum > 0 && remaining > 0) {
      for (const t of secondPass) {
        if (t.calculationMethod !== TaxCalculationMethod.PERCENTAGE) continue;
        const amt = Math.round((remaining * t.rate / (100 + secondPctSum)) * 100) / 100;
        items.push({ name: t.name, amount: amt });
      }
    }

    const tax = Math.min(gross, Math.round(items.reduce((s, i) => s + i.amount, 0) * 100) / 100);
    const net = Math.round((gross - tax) * 100) / 100;
    return { gross, net, tax, items };
  }
}

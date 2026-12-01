import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, Input, Signal } from '@angular/core';
import { AccrualResponse } from '../../../../core/models/billing/accrual-response.model';
import { FolioResponse } from '../../../../core/models/billing/folio-response.model';

export interface AccrualBillingPanelContext {
  accruals: Signal<AccrualResponse[]>;
  cancelledAccruals: Signal<AccrualResponse[]>;
  allAccrualsSelected: Signal<boolean>;
  selectableAccrualIds: Signal<number[]>;
  selectedAccruals: Signal<AccrualResponse[]>;
  selectedAccrualTotal: Signal<number>;
  selectedFolioIds: Signal<number[]>;
  selectedFolio: Signal<FolioResponse | null>;
  openFolios: Signal<FolioResponse[]>;
  closedFolios: Signal<FolioResponse[]>;
  totalAmount: Signal<number>;
  unassignedError: Signal<string>;
  saving: Signal<boolean>;
  folioAccruals(folio: FolioResponse): AccrualResponse[];
  toggleAllAccrualSelection(event: Event): void;
  toggleAccrualSelection(id: number, event: Event): void;
  isAccrualSelected(id: number): boolean;
  isFolioSelected(id: number): boolean;
  toggleFolioSelection(id: number, event: Event): void;
  canSelectFolioForConsolidation(folio: FolioResponse): boolean;
  consolidateSelectedToNewFolio(): void;
  cancelAccrual(accrual: AccrualResponse): void;
  reactivateAccrual(accrual: AccrualResponse): void;
  attachSelectedAccrualsToFolio(): void;
  openFolioForm(): void;
  openFolioDetails(folio: FolioResponse): void;
  trackAccrual(index: number, accrual: AccrualResponse): number;
  trackFolio(index: number, folio: FolioResponse): number;
}

@Component({
  selector: 'app-accrual-billing-panels',
  standalone: true,
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './accrual-billing-panels.html',
  styleUrl: './accrual-billing-panels.scss'
})
export class AccrualBillingPanels {
  @Input({ required: true }) tab!: AccrualBillingPanelContext;
}

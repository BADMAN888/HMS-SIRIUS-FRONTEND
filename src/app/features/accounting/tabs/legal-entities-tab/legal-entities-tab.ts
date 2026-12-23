import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LegalEntitiesTab as HotelLegalEntitiesTab } from '../../../hotel-settings/tabs/legal-entities-tab/legal-entities-tab';
import { LegalEntityResponse } from '../../../../core/models/legal-entity-response.model';
import { HotelContextService } from '../../../../core/services/hotel-context.service';
import { HotelService } from '../../../../core/services/hotel.service';
import { LegalEntityService } from '../../../../core/services/legal-entity.service';
import { apiErrorMessage } from '../../../../core/utils/api-error-message';

@Component({
  selector: 'app-accounting-legal-entities-tab', standalone: true, imports: [FormsModule, HotelLegalEntitiesTab],
  templateUrl: './legal-entities-tab.html', styleUrl: '../../shared/accounting-panel.scss'
})
export class AccountingLegalEntitiesTab {
  private readonly context = inject(HotelContextService);
  private readonly hotels = inject(HotelService);
  private readonly legal = inject(LegalEntityService);
  readonly entities = signal<LegalEntityResponse[]>([]);
  readonly selected = signal<number[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  private readonly reload = signal(0);
  readonly hotel = this.context.selectedHotel;

  constructor() {
    effect(onCleanup => {
      const hotel = this.hotel();
      this.reload();
      this.selected.set((hotel?.legalEntities ?? []).map(e => e.id));
      this.entities.set([]);
      if (!hotel) return;
      const sub = this.legal.getAll().subscribe({
        next: rows => this.entities.set(rows),
        error: e => this.error.set(apiErrorMessage(e, 'Не вдалося завантажити юридичних осіб.'))
      });
      onCleanup(() => sub.unsubscribe());
    });
  }
  changed(): void {
    this.reload.update(n => n + 1);
  }
  toggle(id: number): void {
    this.selected.update(ids => ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]);
  }
  save(): void {
    const hotel = this.hotel();
    if (!hotel || this.busy()) return;
    this.busy.set(true); this.error.set(''); this.notice.set('');
    this.hotels.setLegalEntities(hotel.id, this.selected()).subscribe({
      next: updated => {
        this.context.updateHotel(updated); this.busy.set(false);
        this.notice.set('Юридичних осіб готелю оновлено.');
      },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося зберегти прив’язку.')); }
    });
  }
}

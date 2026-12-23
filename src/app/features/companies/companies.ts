import { Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CompanyResponse } from '../../core/models/company-response.model';
import { LegalEntityResponse } from '../../core/models/legal-entity-response.model';
import { CompanyService } from '../../core/services/company.service';
import { LegalEntityService } from '../../core/services/legal-entity.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { companySlug } from './company-url';

@Component({
  selector: 'app-companies', standalone: true, imports: [FormsModule, RouterLink, MatIconModule],
  templateUrl: './companies.html', styleUrls: ['./company-page.scss', './companies.scss']
})
export class Companies {
  private readonly api = inject(CompanyService);
  private readonly legal = inject(LegalEntityService);
  readonly companies = signal<CompanyResponse[]>([]);
  readonly entities = signal<LegalEntityResponse[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly creating = signal(false);
  readonly query = signal('');
  readonly filtered = computed(() => {
    const q = this.query().trim().toLocaleLowerCase();
    return this.companies().filter(c => !q || (c.shortName + ' ' + c.fullName + ' ' + c.edrpou).toLocaleLowerCase().includes(q));
  });
  legalEntityId: number | null = null;
  readonly available = computed(() => {
    const used = new Set(this.companies().map(c => c.legalEntityId));
    return this.entities().filter(e => e.active && !used.has(e.id));
  });
  readonly slug = (c: CompanyResponse) => companySlug(c, this.companies());

  constructor() { this.load(); }

  load(): void {
    this.busy.set(true); this.error.set('');
    this.api.getAll().subscribe({
      next: rows => { this.companies.set(rows); this.busy.set(false); },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося завантажити компанії.')); }
    });
  }
  startCreate(): void {
    this.creating.set(true); this.legalEntityId = null; this.error.set(''); this.notice.set('');
    this.busy.set(true);
    this.legal.getAll().subscribe({
      next: rows => { this.entities.set(rows); this.busy.set(false); },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося завантажити юридичних осіб.')); }
    });
  }
  create(): void {
    const id = this.legalEntityId;
    if (!id || this.busy() || !this.available().some(e => e.id === id)) return;
    this.busy.set(true); this.error.set('');
    this.api.create({ legalEntityId: id }).subscribe({
      next: () => {
        this.creating.set(false); this.legalEntityId = null;
        this.notice.set('Компанію створено.'); this.load();
      },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося створити компанію.')); }
    });
  }
}

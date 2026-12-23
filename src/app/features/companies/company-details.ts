import { DatePipe } from '@angular/common';
import { Component, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePicker } from '../../shared/date-picker/date-picker';
import { Router } from '@angular/router';
import { concatMap, map } from 'rxjs';
import { Nationality } from '../../core/models/enums/nationality.enum';
import { OrganizationalLegalForm } from '../../core/models/enums/organizational-legal-form.enum';
import { LegalEntityRequest } from '../../core/models/legal-entity-request.model';
import { LegalEntityService } from '../../core/services/legal-entity.service';
import { LegalEntityBankAccounts } from '../../shared/legal-entity-bank-accounts/legal-entity-bank-accounts';
import { CompanyDirectory } from './company-directory';
import { CompanyType } from '../../core/services/company-directory.service';
import { CompanyPageBase } from './company-page.base';
import { CompanyChanges } from './company-changes';
import { MatIconModule } from '@angular/material/icon';
import { CompanyNavigation } from './company-navigation';
import { companySlug } from './company-url';

@Component({
  selector: 'app-company-details', standalone: true, imports: [FormsModule, DatePicker, DatePipe, CompanyNavigation, CompanyChanges, MatIconModule, LegalEntityBankAccounts, CompanyDirectory],
  templateUrl: './company-details.html', styleUrl: './company-page.scss'
})
export class CompanyDetails extends CompanyPageBase {
  private readonly legal = inject(LegalEntityService);
  private readonly router = inject(Router);
  readonly countries = Object.values(Nationality);
  readonly forms = Object.values(OrganizationalLegalForm);
  form: LegalEntityRequest = { fullName: '', shortName: '', edrpou: '', organizationalLegalForm: OrganizationalLegalForm.LLC };
  note = '';
  commercialName = '';
  companyType: CompanyType = 'OTHER';
  website = '';
  defaultLanguage = '';
  readonly companyTypes: { value: CompanyType; label: string }[] = [
    { value: 'CORPORATE', label: 'Корпоративна' }, { value: 'TRAVEL_AGENCY', label: 'Турагенція' },
    { value: 'TOUR_OPERATOR', label: 'Туроператор' }, { value: 'PARTNER', label: 'Партнер' }, { value: 'OTHER', label: 'Інша' }
  ];
  confirming = false;
  historyOpen = false;
  constructor() {
    super();
    effect(() => {
      const c = this.company();
      if (!c) return;
      const e = c.legalEntity;
      this.form = { fullName: e.fullName, shortName: e.shortName, edrpou: e.edrpou,
        registrationDate: e.registrationDate, organizationalLegalForm: e.organizationalLegalForm,
        vatPayer: e.vatPayer, excisePayer: e.excisePayer, address: e.address ?? '', country: e.country ?? null };
      this.note = c.note ?? '';
      this.commercialName = c.name ?? ''; this.companyType = c.companyType ?? 'OTHER';
      this.website = c.website ?? ''; this.defaultLanguage = c.defaultLanguage ?? '';
    });
  }
  save(): void {
    const c = this.company();
    if (!c || this.busy()) return;
    if (!this.form.fullName.trim() || !this.form.shortName.trim() || !/^\d{8}$/.test(this.form.edrpou)) {
      this.error.set('Вкажіть назви та ЄДРПОУ з 8 цифр.'); return;
    }
    this.busy.set(true); this.error.set(''); this.notice.set('');
    this.legal.update(c.legalEntityId, { ...this.form }).pipe(
      concatMap(() => this.finance.card(c.id, { note: this.note.trim() || null, name: this.commercialName.trim() || null, companyType: this.companyType, website: this.website.trim() || null, defaultLanguage: this.defaultLanguage.trim() || null })),
      concatMap(() => this.api.getAll())
    ).subscribe({
      next: rows => {
        this.busy.set(false);
        const updated = rows.find(x => x.id === c.id);
        if (!updated) { this.error.set('Зміни збережено. Оновіть список компаній.'); return; }
        const slug = companySlug(updated, rows);
        this.notice.set('Зміни збережено.');
        if (slug !== this.slug()) void this.router.navigate(['/companies', slug], { replaceUrl: true });
        else this.refresh();
      },
      error: e => this.fail(e)
    });
  }
  toggleStatus(): void {
    const c = this.company();
    if (!c || this.busy()) return;
    if (!this.confirming) { this.confirming = true; return; }
    this.busy.set(true); this.error.set('');
    (c.active ? this.api.deactivate(c.id).pipe(map(() => null)) : this.finance.activate(c.id).pipe(map(() => null))).subscribe({
      next: () => { this.busy.set(false); this.confirming = false; this.notice.set('Статус змінено.'); this.refresh(); },
      error: e => this.fail(e)
    });
  }
  countryLabel(c: Nationality): string { return c.toLowerCase().split('_').map(s => s[0].toUpperCase() + s.slice(1)).join(' '); }
}

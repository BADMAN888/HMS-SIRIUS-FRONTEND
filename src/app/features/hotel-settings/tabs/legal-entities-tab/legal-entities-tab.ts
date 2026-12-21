import { Component, Input, OnInit, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import type { HotelSettings } from '../../hotel-settings';
import { LegalEntityService } from '../../../../core/services/legal-entity.service';
import { LegalEntityRequest } from '../../../../core/models/legal-entity-request.model';
import { LegalEntityResponse } from '../../../../core/models/legal-entity-response.model';
import { OrganizationalLegalForm } from '../../../../core/models/enums/organizational-legal-form.enum';
import { apiErrorMessage } from '../../../../core/utils/api-error-message';

const LEGAL_FORM_LABELS: Record<OrganizationalLegalForm, string> = {
  [OrganizationalLegalForm.LLC]: 'ТОВ (Товариство з обмеженою відповідальністю)',
  [OrganizationalLegalForm.PRIVATE_ENTERPRISE]: 'ПП (Приватне підприємство)',
  [OrganizationalLegalForm.JOINT_STOCK_COMPANY]: 'АТ (Акціонерне товариство)',
  [OrganizationalLegalForm.GENERAL_PARTNERSHIP]: 'ПТ (Повне товариство)',
  [OrganizationalLegalForm.LIMITED_PARTNERSHIP]: 'КТ (Командитне товариство)',
  [OrganizationalLegalForm.COOPERATIVE]: 'Кооператив',
  [OrganizationalLegalForm.STATE_ENTERPRISE]: 'ДП (Державне підприємство)',
  [OrganizationalLegalForm.MUNICIPAL_ENTERPRISE]: 'КП (Комунальне підприємство)',
  [OrganizationalLegalForm.OTHER]: 'Інша'
};

@Component({
  selector: 'app-legal-entities-tab',
  standalone: true,
  imports: [FormsModule, DatePipe],
  templateUrl: './legal-entities-tab.html',
  styleUrl: './legal-entities-tab.scss'
})
export class LegalEntitiesTab implements OnInit {
  private readonly legalApi = inject(LegalEntityService);

  @Input() tab?: HotelSettings;
  readonly changed = output<void>();

  readonly legalForms = Object.values(OrganizationalLegalForm);
  readonly entities = signal<LegalEntityResponse[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly editingId = signal<number | null>(null);
  readonly editingActive = signal<boolean>(true);

  form: LegalEntityRequest = this.emptyForm();

  ngOnInit(): void {
    this.loadEntities();
  }

  private emptyForm(): LegalEntityRequest {
    return {
      fullName: '',
      shortName: '',
      edrpou: '',
      registrationDate: null,
      organizationalLegalForm: OrganizationalLegalForm.LLC,
      vatPayer: true,
      excisePayer: true
    };
  }

  legalFormLabel(form: OrganizationalLegalForm): string {
    return LEGAL_FORM_LABELS[form] ?? form;
  }

  isAdmin(): boolean {
    const role = this.tab?.me()?.role;
    return !role || role === 'ADMIN';
  }

  loadEntities(): void {
    this.loading.set(true);
    this.error.set('');
    this.legalApi.getAll().subscribe({
      next: list => {
        const sorted = [...(list ?? [])].sort((a, b) => a.shortName.localeCompare(b.shortName, 'uk'));
        this.entities.set(sorted);
        this.loading.set(false);
      },
      error: e => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося завантажити юридичні особи.'));
      }
    });
  }

  startNew(): void {
    this.editingId.set(null);
    this.editingActive.set(true);
    this.form = this.emptyForm();
    this.error.set('');
    this.notice.set('');
  }

  selectEntity(entity: LegalEntityResponse): void {
    this.editingId.set(entity.id);
    this.editingActive.set(entity.active);
    this.form = {
      fullName: entity.fullName,
      shortName: entity.shortName,
      edrpou: entity.edrpou,
      registrationDate: entity.registrationDate ?? null,
      organizationalLegalForm: entity.organizationalLegalForm,
      vatPayer: entity.vatPayer,
      excisePayer: entity.excisePayer
    };
    this.error.set('');
    this.notice.set('');
  }

  save(): void {
    const shortName = this.form.shortName.trim();
    const fullName = this.form.fullName.trim();
    const edrpou = this.form.edrpou.trim();

    if (!shortName || !fullName) {
      this.error.set('Вкажіть коротку та повну назву юридичної особи.');
      return;
    }
    if (!/^\d{8}$/.test(edrpou)) {
      this.error.set('ЄДРПОУ повинен містити рівно 8 цифр.');
      return;
    }

    const request: LegalEntityRequest = {
      fullName,
      shortName,
      edrpou,
      registrationDate: this.form.registrationDate ? this.form.registrationDate : null,
      organizationalLegalForm: this.form.organizationalLegalForm,
      vatPayer: this.form.vatPayer,
      excisePayer: this.form.excisePayer
    };

    const id = this.editingId();
    const op = id ? this.legalApi.update(id, request) : this.legalApi.create(request);

    this.saving.set(true);
    this.error.set('');
    this.notice.set('');

    op.subscribe({
      next: saved => {
        this.saving.set(false);
        this.loadEntities();
        this.tab?.refreshLegalEntities();
        this.changed.emit();
        if (id) {
          this.selectEntity(saved);
          this.notice.set(`Юридичну особу «${saved.shortName}» оновлено.`);
        } else {
          this.startNew();
          this.notice.set(`Юридичну особу «${saved.shortName}» створено.`);
        }
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося зберегти юридичну особу.'));
      }
    });
  }

  toggleActive(): void {
    const id = this.editingId();
    if (!id) return;

    const currentlyActive = this.editingActive();
    const op = currentlyActive ? this.legalApi.deactivate(id) : this.legalApi.activate(id);

    this.saving.set(true);
    this.error.set('');
    this.notice.set('');

    op.subscribe({
      next: () => {
        this.saving.set(false);
        this.editingActive.set(!currentlyActive);
        this.loadEntities();
        this.tab?.refreshLegalEntities();
        this.changed.emit();
        this.notice.set(currentlyActive ? 'Юридичну особу деактивовано.' : 'Юридичну особу активовано.');
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося змінити статус юридичної особи.'));
      }
    });
  }
}

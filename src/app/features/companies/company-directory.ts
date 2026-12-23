import { Component, effect, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FormDialog } from '../../shared/form-dialog/form-dialog';
import { HotelContextService } from '../../core/services/hotel-context.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { CompanyContact, CompanyDirectoryService, ContactRequest } from '../../core/services/company-directory.service';

@Component({
  selector: 'app-company-directory', standalone: true, imports: [FormsModule, FormDialog, NgTemplateOutlet],
  templateUrl: './company-directory.html', styleUrls: ['./company-page.scss', './company-directory.scss']
})
export class CompanyDirectory {
  readonly companyId = input.required<number>();
  private readonly api = inject(CompanyDirectoryService);
  readonly hotelId = inject(HotelContextService).selectedHotelId;
  readonly contacts = signal<CompanyContact[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly editingContact = signal(false);
  readonly contactId = signal<number | null>(null);
  private readonly reload = signal(0);
  contactForm: ContactRequest = this.emptyContact();
  private contactHotel: number | null = null;

  constructor() {
    effect(onCleanup => {
      const id = this.companyId(); this.reload();
      this.contacts.set([]); this.error.set(''); this.busy.set(true);
      const sub = this.api.contacts(id).subscribe({
        next: data => { this.contacts.set(data); this.busy.set(false); },
        error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося завантажити контакти.')); }
      });
      onCleanup(() => sub.unsubscribe());
    });
  }
  private emptyContact(): ContactRequest {
    return { profileId: null, firstName: '', lastName: '', position: '', phone: null, email: null, primaryContact: false, active: true };
  }
  openContact(c?: CompanyContact): void {
    this.contactId.set(c?.id ?? null); this.contactHotel = c?.hotelId ?? null;
    this.contactForm = c ? { profileId: c.profileId, firstName: c.firstName, lastName: c.lastName,
      position: c.position ?? '', phone: c.phone, email: c.email, primaryContact: c.primaryContact, active: c.active } : this.emptyContact();
    this.editingContact.set(true); this.error.set('');
  }
  saveContact(): void {
    const hotel = this.contactHotel ?? this.hotelId();
    if (!hotel || this.busy()) { this.error.set('Оберіть готель для профілю контакту.'); return; }
    this.busy.set(true); this.error.set('');
    this.api.saveContact(this.companyId(), hotel, this.contactId(), { ...this.contactForm, phone: this.contactForm.phone?.trim() || null, email: this.contactForm.email?.trim() || null }).subscribe({
      next: () => { this.editingContact.set(false); this.done(); }, error: e => this.fail(e)
    });
  }
  private done(): void { this.busy.set(false); this.reload.update(n => n + 1); }
  private fail(e: unknown): void { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося зберегти зміни.')); }
}

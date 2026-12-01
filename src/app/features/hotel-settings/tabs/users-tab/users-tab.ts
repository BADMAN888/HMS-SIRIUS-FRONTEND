import { Component, Input, OnChanges, SimpleChanges, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { HotelUserService } from '../../../../core/services/hotel-user.service';
import { AuditLogResponse, HOTEL_USER_ROLES, HotelUserResponse, UserInvitationResponse, UserRole } from '../../../../core/models/user.model';
import { apiErrorMessage } from '../../../../core/utils/api-error-message';

interface UserForm {
  fullName: string;
  email: string;
  role: UserRole;
  password: string;
  enabled: boolean;
}

@Component({
  selector: 'app-users-tab',
  standalone: true,
  imports: [FormsModule, DatePipe],
  templateUrl: './users-tab.html',
  styleUrl: './users-tab.scss'
})
export class UsersTab implements OnChanges {
  private readonly usersApi = inject(HotelUserService);

  @Input({ required: true }) hotelId!: number;
  @Input() currentUserId: number | null = null;

  readonly roles = HOTEL_USER_ROLES;
  readonly users = signal<HotelUserResponse[]>([]);
  readonly invitations = signal<UserInvitationResponse[]>([]);
  readonly audit = signal<AuditLogResponse[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly editingUserId = signal<number | null>(null);
  readonly passwordUserId = signal<number | null>(null);
  readonly newPassword = signal('');
  readonly inviteForm = signal({ fullName: '', email: '', role: 'RECEPTIONIST' as UserRole });

  form: UserForm = this.emptyForm();

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['hotelId'] && this.hotelId) this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.usersApi.getByHotel(this.hotelId).subscribe({
      next: users => { this.users.set(users ?? []); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося завантажити користувачів.')); }
    });
    this.usersApi.getInvitations(this.hotelId).subscribe({ next: list => this.invitations.set(list ?? []), error: () => this.invitations.set([]) });
    this.usersApi.getAudit(this.hotelId).subscribe({ next: list => this.audit.set(list ?? []), error: () => this.audit.set([]) });
  }

  invite(): void {
    const f = this.inviteForm();
    if (!f.fullName.trim() || !f.email.trim()) return;
    this.saving.set(true);
    this.error.set(''); this.notice.set('');
    this.usersApi.invite(this.hotelId, { fullName: f.fullName.trim(), email: f.email.trim(), role: f.role }).subscribe({
      next: inv => { this.invitations.update(list => [inv, ...list]); this.inviteForm.set({ fullName: '', email: '', role: 'RECEPTIONIST' }); this.saving.set(false); this.notice.set('Запрошення створено.'); },
      error: e => { this.saving.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося створити запрошення.')); }
    });
  }

  startCreate(): void {
    this.editingUserId.set(null);
    this.passwordUserId.set(null);
    this.newPassword.set('');
    this.form = this.emptyForm();
    this.error.set('');
    this.notice.set('');
  }

  edit(user: HotelUserResponse): void {
    this.editingUserId.set(user.id);
    this.passwordUserId.set(null);
    this.newPassword.set('');
    this.form = { fullName: user.fullName, email: user.email, role: this.normalizeRole(user.role), password: '', enabled: user.enabled };
    this.error.set('');
    this.notice.set('');
  }

  save(): void {
    const fullName = this.form.fullName.trim();
    const email = this.form.email.trim();
    if (!fullName || !email) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');

    const editingId = this.editingUserId();
    if (editingId) {
      this.usersApi.update(this.hotelId, editingId, { fullName, email, role: this.form.role, enabled: this.form.enabled }).subscribe({
        next: updated => {
          this.users.update(list => list.map(u => u.id === updated.id ? updated : u));
          this.saving.set(false);
          this.notice.set('Користувача оновлено.');
          this.startCreate();
        },
        error: e => { this.saving.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося зберегти користувача.')); }
      });
      return;
    }

    if (this.form.password.length < 12) {
      this.saving.set(false);
      this.error.set('Пароль має містити щонайменше 12 символів.');
      return;
    }
    this.usersApi.create(this.hotelId, { fullName, email, role: this.form.role, password: this.form.password }).subscribe({
      next: created => {
        this.users.update(list => [...list, created].sort((a, b) => a.fullName.localeCompare(b.fullName)));
        this.saving.set(false);
        this.notice.set('Користувача створено.');
        this.startCreate();
      },
      error: e => { this.saving.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося створити користувача.')); }
    });
  }

  toggleEnabled(user: HotelUserResponse): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    this.usersApi.update(this.hotelId, user.id, {
      fullName: user.fullName,
      email: user.email,
      role: this.normalizeRole(user.role),
      enabled: !user.enabled
    }).subscribe({
      next: updated => {
        this.users.update(list => list.map(u => u.id === updated.id ? updated : u));
        this.saving.set(false);
        this.notice.set(updated.enabled ? 'Користувача увімкнено.' : 'Користувача вимкнено.');
      },
      error: e => { this.saving.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося змінити статус користувача.')); }
    });
  }

  openPasswordReset(user: HotelUserResponse): void {
    this.passwordUserId.set(user.id);
    this.newPassword.set('');
    this.error.set('');
    this.notice.set('');
  }

  submitPasswordReset(user: HotelUserResponse): void {
    const password = this.newPassword().trim();
    if (password.length < 12) { this.error.set('Новий пароль має містити щонайменше 12 символів.'); return; }
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    this.usersApi.resetPassword(this.hotelId, user.id, password).subscribe({
      next: () => {
        this.saving.set(false);
        this.passwordUserId.set(null);
        this.newPassword.set('');
        this.notice.set('Пароль оновлено.');
      },
      error: e => { this.saving.set(false); this.error.set(apiErrorMessage(e, 'Не вдалося оновити пароль.')); }
    });
  }

  roleLabel(role: string): string {
    return this.roles.find(r => r.value === role)?.label ?? role;
  }

  private normalizeRole(role: string): UserRole {
    return this.roles.some(r => r.value === role) ? role as UserRole : 'RECEPTIONIST';
  }

  private emptyForm(): UserForm {
    return { fullName: '', email: '', role: 'RECEPTIONIST', password: '', enabled: true };
  }
}
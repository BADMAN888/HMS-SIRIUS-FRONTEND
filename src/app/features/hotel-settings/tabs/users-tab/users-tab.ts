import { Component, Input, OnChanges, SimpleChanges, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { HotelUserService } from '../../../../core/services/hotel-user.service';
import { HotelContextService } from '../../../../core/services/hotel-context.service';
import {
  AuditLogResponse,
  HOTEL_PERMISSIONS,
  HOTEL_USER_ROLES,
  HotelUserResponse,
  ROLE_DEFAULT_PERMISSIONS,
  UserPermission,
  UserRole
} from '../../../../core/models/user.model';
import { apiErrorMessage } from '../../../../core/utils/api-error-message';

interface UserForm {
  fullName: string;
  email: string;
  role: UserRole;
  password: string;
  enabled: boolean;
  permissions: UserPermission[];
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
  private readonly hotelContext = inject(HotelContextService);

  @Input() hotelId: number | null = null;
  @Input() currentUserId: number | null = null;

  readonly roles = HOTEL_USER_ROLES;
  readonly allPermissions = HOTEL_PERMISSIONS;
  readonly users = signal<HotelUserResponse[]>([]);
  readonly audit = signal<AuditLogResponse[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly editingUserId = signal<number | null>(null);
  readonly showPasswordSection = signal(false);
  readonly showPasswordText = signal(false);
  readonly newPassword = signal('');

  form: UserForm = this.emptyForm();
  private lastLoadedHotelId: number | null = null;

  constructor() {
    effect(() => {
      const id = this.activeHotelId();
      if (!id || id === this.lastLoadedHotelId) return;
      this.lastLoadedHotelId = id;
      this.startCreate();
      this.load(id);
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['hotelId']) {
      const id = this.activeHotelId();
      if (id && id !== this.lastLoadedHotelId) {
        this.lastLoadedHotelId = id;
        this.startCreate();
        this.load(id);
      }
    }
  }

  private activeHotelId(): number | null {
    return this.hotelContext.selectedHotelId() ?? this.hotelId ?? null;
  }

  load(targetHotelId?: number | null): void {
    const hotelId = targetHotelId ?? this.activeHotelId();
    if (!hotelId) return;
    this.loading.set(true);
    this.error.set('');
    this.usersApi.getByHotel(hotelId).subscribe({
      next: users => {
        this.users.set(users ?? []);
        this.loading.set(false);
      },
      error: e => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося завантажити користувачів.'));
      }
    });
    this.usersApi.getAudit(hotelId).subscribe({
      next: list => this.audit.set(list ?? []),
      error: () => this.audit.set([])
    });
  }

  startCreate(): void {
    this.editingUserId.set(null);
    this.showPasswordSection.set(false);
    this.showPasswordText.set(false);
    this.newPassword.set('');
    this.form = this.emptyForm();
    this.error.set('');
    this.notice.set('');
  }

  edit(user: HotelUserResponse): void {
    const role = this.normalizeRole(user.role);
    const permissions = user.permissions && user.permissions.length
      ? [...user.permissions]
      : [...(ROLE_DEFAULT_PERMISSIONS[role] ?? [])];
    this.editingUserId.set(user.id);
    this.showPasswordSection.set(false);
    this.showPasswordText.set(false);
    this.newPassword.set('');
    this.form = {
      fullName: user.fullName,
      email: user.email,
      role,
      password: '',
      enabled: user.enabled,
      permissions
    };
    this.error.set('');
    this.notice.set('');
  }

  onRoleChange(role: UserRole): void {
    this.form.role = role;
    if (!this.editingUserId()) {
      this.form.permissions = [...(ROLE_DEFAULT_PERMISSIONS[role] ?? [])];
    }
  }

  applyRolePermissions(): void {
    this.form.permissions = [...(ROLE_DEFAULT_PERMISSIONS[this.form.role] ?? [])];
  }

  hasPermission(permission: UserPermission): boolean {
    return this.form.permissions.includes(permission);
  }

  togglePermission(permission: UserPermission, checked: boolean): void {
    if (checked) {
      if (!this.form.permissions.includes(permission)) {
        this.form.permissions = [...this.form.permissions, permission];
      }
    } else {
      this.form.permissions = this.form.permissions.filter(p => p !== permission);
    }
  }

  togglePasswordSection(): void {
    this.showPasswordSection.update(v => !v);
    this.showPasswordText.set(false);
    this.newPassword.set('');
    this.error.set('');
  }

  togglePasswordText(): void {
    this.showPasswordText.update(v => !v);
  }

  save(): void {
    const hotelId = this.activeHotelId();
    if (!hotelId) {
      this.error.set('Оберіть активний готель у бічному меню.');
      return;
    }
    const fullName = this.form.fullName.trim();
    const email = this.form.email.trim();
    if (!fullName || !email) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');

    const editingId = this.editingUserId();
    if (editingId) {
      this.usersApi.update(hotelId, editingId, {
        fullName,
        email,
        role: this.form.role,
        enabled: this.form.enabled,
        permissions: this.form.permissions
      }).subscribe({
        next: updated => {
          this.users.update(list => list.map(u => u.id === updated.id ? updated : u));
          this.saving.set(false);
          this.edit(updated);
          this.notice.set('Користувача оновлено.');
        },
        error: e => {
          this.saving.set(false);
          this.error.set(apiErrorMessage(e, 'Не вдалося зберегти користувача.'));
        }
      });
      return;
    }

    if (this.form.password.length < 8) {
      this.saving.set(false);
      this.showPasswordSection.set(true);
      this.error.set('Пароль має містити щонайменше 8 символів.');
      return;
    }
    this.usersApi.create(hotelId, {
      fullName,
      email,
      role: this.form.role,
      password: this.form.password,
      permissions: this.form.permissions
    }).subscribe({
      next: created => {
        this.users.update(list => [...list, created].sort((a, b) => a.fullName.localeCompare(b.fullName)));
        this.saving.set(false);
        this.edit(created);
        this.notice.set('Користувача створено.');
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося створити користувача.'));
      }
    });
  }

  submitPasswordReset(): void {
    const hotelId = this.activeHotelId();
    const editingId = this.editingUserId();
    if (!hotelId || !editingId) return;
    const password = this.newPassword().trim();
    if (password.length < 8) {
      this.error.set('Новий пароль має містити щонайменше 8 символів.');
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    this.usersApi.resetPassword(hotelId, editingId, password).subscribe({
      next: () => {
        this.saving.set(false);
        this.showPasswordSection.set(false);
        this.showPasswordText.set(false);
        this.newPassword.set('');
        this.notice.set('Пароль оновлено.');
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Не вдалося оновити пароль.'));
      }
    });
  }

  roleLabel(role: string): string {
    return this.roles.find(r => r.value === role)?.label ?? role;
  }

  private normalizeRole(role: string): UserRole {
    return this.roles.some(r => r.value === role) ? role as UserRole : 'RECEPTIONIST';
  }

  private emptyForm(): UserForm {
    const defaultRole: UserRole = 'RECEPTIONIST';
    return {
      fullName: '',
      email: '',
      role: defaultRole,
      password: '',
      enabled: true,
      permissions: [...(ROLE_DEFAULT_PERMISSIONS[defaultRole] ?? [])]
    };
  }
}

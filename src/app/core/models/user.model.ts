export type UserRole = 'ADMIN' | 'HOTEL_ADMIN' | 'MANAGER' | 'ACCOUNTANT' | 'RECEPTIONIST' | 'HOUSEKEEPING' | 'VIEWER';

export type UserPermission =
  | 'RESERVATIONS_VIEW'
  | 'RESERVATIONS_MANAGE'
  | 'GUESTS_VIEW'
  | 'GUESTS_MANAGE'
  | 'FINANCE_VIEW'
  | 'FINANCE_MANAGE'
  | 'HOUSEKEEPING_ACCESS'
  | 'REPORTS_VIEW'
  | 'PRICING_MANAGE'
  | 'HOTEL_SETTINGS_MANAGE'
  | 'USERS_MANAGE'
  | 'AUDIT_VIEW';

export interface HotelUserResponse {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  hotelId: number | null;
  enabled: boolean;
  lastLoginAt: string | null;
  permissions?: UserPermission[];
}

export interface HotelUserRequest {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  permissions?: UserPermission[];
}

export interface HotelUserUpdateRequest {
  fullName: string;
  email: string;
  role: UserRole;
  enabled: boolean;
  permissions?: UserPermission[];
}

export interface MeResponse {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  hotelId: number | null;
  enabled: boolean;
  lastLoginAt: string | null;
  permissions?: UserPermission[];
}

export interface AuditLogResponse {
  id: number;
  occurredAt: string;
  actorUserId: number | null;
  actorEmail: string | null;
  actorRole: string | null;
  hotelId: number | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  details: string | null;
  ipAddress: string | null;
}

export const HOTEL_USER_ROLES: { value: UserRole; label: string }[] = [
  { value: 'HOTEL_ADMIN', label: 'Адміністратор готелю' },
  { value: 'MANAGER', label: 'Менеджер' },
  { value: 'ACCOUNTANT', label: 'Бухгалтер' },
  { value: 'RECEPTIONIST', label: 'Рецепція' },
  { value: 'HOUSEKEEPING', label: 'Покоївка' },
  { value: 'VIEWER', label: 'Перегляд' }
];

export const HOTEL_PERMISSIONS: { value: UserPermission; label: string }[] = [
  { value: 'RESERVATIONS_VIEW', label: 'Перегляд бронювань та сітки' },
  { value: 'RESERVATIONS_MANAGE', label: 'Керування бронюваннями та групами' },
  { value: 'GUESTS_VIEW', label: 'Перегляд гостей' },
  { value: 'GUESTS_MANAGE', label: 'Редагування гостей і документів' },
  { value: 'FINANCE_VIEW', label: 'Перегляд фінансів і фоліо' },
  { value: 'FINANCE_MANAGE', label: 'Оплати, нарахування та каса' },
  { value: 'HOUSEKEEPING_ACCESS', label: 'Доступ до Housekeeping' },
  { value: 'REPORTS_VIEW', label: 'Перегляд звітів' },
  { value: 'PRICING_MANAGE', label: 'Керування тарифами та цінами' },
  { value: 'HOTEL_SETTINGS_MANAGE', label: 'Налаштування готелю і номерів' },
  { value: 'USERS_MANAGE', label: 'Керування користувачами' },
  { value: 'AUDIT_VIEW', label: 'Перегляд аудиту дій' }
];

export const ROLE_DEFAULT_PERMISSIONS: Record<UserRole, UserPermission[]> = {
  ADMIN: HOTEL_PERMISSIONS.map(p => p.value),
  HOTEL_ADMIN: HOTEL_PERMISSIONS.map(p => p.value),
  MANAGER: [
    'RESERVATIONS_VIEW',
    'RESERVATIONS_MANAGE',
    'GUESTS_VIEW',
    'GUESTS_MANAGE',
    'FINANCE_VIEW',
    'FINANCE_MANAGE',
    'HOUSEKEEPING_ACCESS',
    'REPORTS_VIEW',
    'PRICING_MANAGE',
    'HOTEL_SETTINGS_MANAGE',
    'AUDIT_VIEW'
  ],
  ACCOUNTANT: [
    'RESERVATIONS_VIEW',
    'GUESTS_VIEW',
    'FINANCE_VIEW',
    'FINANCE_MANAGE',
    'REPORTS_VIEW'
  ],
  RECEPTIONIST: [
    'RESERVATIONS_VIEW',
    'RESERVATIONS_MANAGE',
    'GUESTS_VIEW',
    'GUESTS_MANAGE',
    'FINANCE_VIEW',
    'FINANCE_MANAGE',
    'HOUSEKEEPING_ACCESS'
  ],
  HOUSEKEEPING: ['HOUSEKEEPING_ACCESS'],
  VIEWER: ['RESERVATIONS_VIEW', 'GUESTS_VIEW', 'FINANCE_VIEW', 'REPORTS_VIEW']
};
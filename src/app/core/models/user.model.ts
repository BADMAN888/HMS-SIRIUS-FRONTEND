export type UserRole = 'ADMIN' | 'HOTEL_ADMIN' | 'MANAGER' | 'ACCOUNTANT' | 'RECEPTIONIST' | 'HOUSEKEEPING' | 'VIEWER';

export interface HotelUserResponse {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  hotelId: number | null;
  enabled: boolean;
  lastLoginAt: string | null;
}

export interface HotelUserRequest {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface HotelUserUpdateRequest {
  fullName: string;
  email: string;
  role: UserRole;
  enabled: boolean;
}

export interface MeResponse {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  hotelId: number | null;
  enabled: boolean;
  lastLoginAt: string | null;
}

export interface UserInvitationResponse {
  id: number;
  hotelId: number;
  fullName: string;
  email: string;
  role: UserRole;
  createdAt: string;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  inviteLink: string | null;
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
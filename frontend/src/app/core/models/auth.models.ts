/** Authentication contracts (Ihi.Cbt.Application.Auth). */

export type UserRole = 'Engineer' | 'Manager' | 'Admin';

export interface UserProfile {
  id: number;
  loginId: string;
  displayName: string;
  role: UserRole;
  organization: string | null;
}

export interface LoginRequest {
  loginId: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  expiresAtUtc: string;
  user: UserProfile;
}

/** Whether a password reset link can still be used. */
export interface ResetTokenStatus {
  valid: boolean;
  expiresAtUtc: string | null;
}

/** Label shown for a role (also the translation key). */
export const ROLE_LABELS: Record<UserRole, string> = {
  Engineer: 'Engineer',
  Manager: 'Manager',
  Admin: 'Admin (Cyient)',
};

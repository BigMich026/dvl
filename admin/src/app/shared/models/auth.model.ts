export type Role = 'ADMIN' | 'STAFF';

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Admin',
  STAFF: 'Staff',
};

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

export interface AdminSession {
  token: string;
  user: AuthUser;
}

export interface InviteAcceptResult {
  user: AuthUser;
  totpUri: string;
  totpSecret: string;
}

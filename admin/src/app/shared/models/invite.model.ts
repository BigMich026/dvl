import { Role } from './auth.model';

export interface CreatedInvite {
  id: string;
  email: string;
  role: Role;
  expiresAt: string;
  token: string;
}

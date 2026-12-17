export interface AuditLog {
  id: string;
  userId: string | null;
  user: { id: string; email: string } | null;
  action: string;
  target: string | null;
  details: unknown;
  createdAt: string;
}

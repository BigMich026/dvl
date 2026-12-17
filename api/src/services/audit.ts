import prisma from '../lib/prisma';

export interface AuditInput {
  userId?: string | null;
  action: string;
  target?: string | null;
  details?: unknown;
}

export async function writeAudit({ userId, action, target, details }: AuditInput): Promise<void> {
  await prisma.auditLog.create({
    data: {
      userId: userId ?? null,
      action,
      target: target ?? null,
      ...(details !== undefined ? { details: details as any } : {}),
    },
  });
}

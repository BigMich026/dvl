import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { AppError } from '../lib/errors';

export interface AuthUser {
  id: string;
  email: string;
  role: 'ADMIN' | 'STAFF';
}

export function signAccessToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role, purpose: 'access' },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN } as any
  );
}

export function signMfaToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role, purpose: 'mfa' },
    env.JWT_SECRET,
    { expiresIn: '5m' } as any
  );
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError(401, 'Missing or invalid Authorization header');

  let payload: any;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw new AppError(401, 'Invalid or expired token');
  }

  if (!payload || payload.purpose !== 'access' || typeof payload.sub !== 'string') {
    throw new AppError(401, 'Invalid token');
  }

  req.user = { id: payload.sub, email: payload.email, role: payload.role };
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) throw new AppError(401, 'Unauthorized');
  if (req.user.role !== 'ADMIN') throw new AppError(403, 'Admin access required');
  next();
}

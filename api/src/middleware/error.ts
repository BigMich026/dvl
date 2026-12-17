import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors';

export function notFound(_req: Request, res: Response): void {
  res.status(404).json({ status: false, message: 'Route not found' });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    res.status(400).json({ status: false, message: 'Validation error', errors: err.issues });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json({
      status: false,
      message: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  console.error('Unhandled error:', err);
  res.status(500).json({ status: false, message: 'Internal server error' });
}

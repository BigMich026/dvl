import { HttpErrorResponse } from '@angular/common/http';
import { ApiResponse } from '../shared/models/api.model';

// Pulls a human-friendly message out of the API error envelope
// ({ status: false, message, errors? }) and falls back for network failures.
export function apiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as ApiResponse | null;
    const fieldMessage = body?.errors?.find((issue) => issue.message)?.message;
    if (fieldMessage) return fieldMessage;
    if (typeof body?.message === 'string' && body.message) return body.message;
    if (err.status === 0) return 'Could not reach the server. Check your connection and try again.';
  }
  return fallback;
}

export function unwrap<T>(res: ApiResponse<T>): T {
  if (res.data === undefined || res.data === null) {
    throw new Error('The server returned an empty response');
  }
  return res.data;
}

import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { unwrap } from '../../utils/api';
import { ApiResponse } from '../models/api.model';
import { AdminSession, AuthUser, InviteAcceptResult } from '../models/auth.model';

const STORAGE_KEY = 'dvl_admin_session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/auth`;

  private readonly _session = signal<AdminSession | null>(this.readSession());
  readonly session = this._session.asReadonly();
  readonly user = computed(() => this._session()?.user ?? null);
  readonly isAuthenticated = computed(() => this._session() !== null);

  get token(): string | null {
    return this._session()?.token ?? null;
  }

  // Step 1 of sign-in: email + password. Depending on the API's TOTP_REQUIRED
  // setting this either stores the session directly or returns an MFA challenge.
  login(
    email: string,
    password: string,
  ): Observable<{ mfaRequired: false } | { mfaRequired: true; challengeToken: string }> {
    return this.http
      .post<
        ApiResponse<{
          mfaRequired: boolean;
          challengeToken?: string;
          token?: string;
          user?: AuthUser;
        }>
      >(`${this.baseUrl}/login`, { email, password })
      .pipe(
        map((res) => {
          const data = res.data;
          if (!data) throw new Error('Login response was missing');

          if (!data.mfaRequired) {
            if (!data.token || !data.user) {
              throw new Error('Login session was missing from the response');
            }
            this.setSession({ token: data.token, user: data.user });
            return { mfaRequired: false as const };
          }

          if (!data.challengeToken) {
            throw new Error('Login challenge was missing from the response');
          }
          return { mfaRequired: true as const, challengeToken: data.challengeToken };
        }),
      );
  }

  // Step 2 of sign-in: TOTP code. Stores the session on success.
  verifyTotp(challengeToken: string, code: string): Observable<AuthUser> {
    return this.http
      .post<ApiResponse<AdminSession>>(`${this.baseUrl}/totp`, { challengeToken, code })
      .pipe(
        map((res) => {
          const session = unwrap(res);
          this.setSession(session);
          return session.user;
        }),
      );
  }

  acceptInvite(token: string, password: string): Observable<InviteAcceptResult> {
    return this.http
      .post<ApiResponse<InviteAcceptResult>>(`${this.baseUrl}/invite/accept`, { token, password })
      .pipe(map((res) => unwrap(res)));
  }

  setSession(session: AdminSession): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    this._session.set(session);
  }

  logout(): void {
    localStorage.removeItem(STORAGE_KEY);
    this._session.set(null);
  }

  private readSession(): AdminSession | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AdminSession;
      if (!parsed?.token || !parsed?.user?.email) return null;
      return parsed;
    } catch {
      return null;
    }
  }
}

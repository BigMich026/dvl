import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { unwrap } from '../../utils/api';
import { ApiResponse } from '../models/api.model';
import { Role } from '../models/auth.model';
import { CreatedInvite } from '../models/invite.model';

@Injectable({ providedIn: 'root' })
export class InviteService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/admin`;

  create(email: string, role: Role): Observable<CreatedInvite> {
    return this.http
      .post<ApiResponse<CreatedInvite>>(`${this.baseUrl}/invites`, { email, role })
      .pipe(map((res) => unwrap(res)));
  }
}

import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { unwrap } from '../../utils/api';
import { ApiResponse } from '../models/api.model';
import { AuditLog } from '../models/audit.model';

@Injectable({ providedIn: 'root' })
export class AuditService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/admin`;

  list(limit = 100): Observable<AuditLog[]> {
    const params = new HttpParams().set('limit', limit);
    return this.http
      .get<ApiResponse<AuditLog[]>>(`${this.baseUrl}/audit`, { params })
      .pipe(map((res) => unwrap(res)));
  }
}

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse, ContactMessage, TrackingResult } from '../models/tracking.model';

@Injectable({ providedIn: 'root' })
export class TrackingService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api`;

  track(trackingNumber: string): Observable<TrackingResult> {
    return this.http
      .get<ApiResponse<TrackingResult>>(
        `${this.baseUrl}/track/${encodeURIComponent(trackingNumber)}`,
      )
      .pipe(
        map((res) => {
          if (!res.data) throw new Error('Tracking response was empty');
          return res.data;
        }),
      );
  }

  sendContact(payload: ContactMessage): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.baseUrl}/contact`, payload);
  }
}

import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { unwrap } from '../../utils/api';
import { ApiResponse } from '../models/api.model';
import {
  CreateEventPayload,
  CreateOrderPayload,
  CreatedOrderResult,
  Delivery,
  DeliveryDetail,
  DeliveryEvent,
  DeliveryStatus,
  Order,
  UpdateDeliveryPayload,
  UpdateEventPayload,
  UpdateOrderPayload,
} from '../models/delivery.model';

@Injectable({ providedIn: 'root' })
export class DeliveryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/admin`;

  list(filters: { status?: DeliveryStatus; q?: string } = {}): Observable<Delivery[]> {
    let params = new HttpParams();
    if (filters.status) params = params.set('status', filters.status);
    if (filters.q) params = params.set('q', filters.q);

    return this.http
      .get<ApiResponse<Delivery[]>>(`${this.baseUrl}/deliveries`, { params })
      .pipe(map((res) => unwrap(res)));
  }

  get(id: string): Observable<DeliveryDetail> {
    return this.http
      .get<ApiResponse<DeliveryDetail>>(`${this.baseUrl}/deliveries/${encodeURIComponent(id)}`)
      .pipe(map((res) => unwrap(res)));
  }

  createOrder(payload: CreateOrderPayload): Observable<CreatedOrderResult> {
    return this.http
      .post<ApiResponse<CreatedOrderResult>>(`${this.baseUrl}/orders`, payload)
      .pipe(map((res) => unwrap(res)));
  }

  update(id: string, payload: UpdateDeliveryPayload): Observable<Delivery> {
    return this.http
      .patch<ApiResponse<Delivery>>(`${this.baseUrl}/deliveries/${encodeURIComponent(id)}`, payload)
      .pipe(map((res) => unwrap(res)));
  }

  remove(id: string): Observable<void> {
    return this.http
      .delete<ApiResponse>(`${this.baseUrl}/deliveries/${encodeURIComponent(id)}`)
      .pipe(map(() => undefined));
  }

  updateOrder(id: string, payload: UpdateOrderPayload): Observable<Order> {
    return this.http
      .patch<ApiResponse<{ order: Order }>>(
        `${this.baseUrl}/deliveries/${encodeURIComponent(id)}/order`,
        payload,
      )
      .pipe(map((res) => unwrap(res).order));
  }

  addEvent(id: string, payload: CreateEventPayload): Observable<DeliveryEvent> {
    return this.http
      .post<ApiResponse<DeliveryEvent>>(
        `${this.baseUrl}/deliveries/${encodeURIComponent(id)}/events`,
        payload,
      )
      .pipe(map((res) => unwrap(res)));
  }

  updateEvent(id: string, eventId: string, payload: UpdateEventPayload): Observable<DeliveryEvent> {
    return this.http
      .patch<ApiResponse<DeliveryEvent>>(
        `${this.baseUrl}/deliveries/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}`,
        payload,
      )
      .pipe(map((res) => unwrap(res)));
  }

  deleteEvent(id: string, eventId: string): Observable<void> {
    return this.http
      .delete<ApiResponse>(
        `${this.baseUrl}/deliveries/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}`,
      )
      .pipe(map(() => undefined));
  }
}

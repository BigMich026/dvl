import { DatePipe, NgClass } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  DELIVERY_STATUSES,
  Delivery,
  DeliveryStatus,
  STATUS_BADGE_CLASSES,
  STATUS_DOT_CLASSES,
  STATUS_LABELS,
} from '../../../shared/models/delivery.model';
import { DeliveryService } from '../../../shared/services/delivery.service';
import { apiErrorMessage } from '../../../utils/api';

@Component({
  selector: 'app-delivery-list',
  imports: [RouterLink, NgClass, DatePipe],
  templateUrl: './delivery-list.html',
})
export class DeliveryListComponent {
  private readonly deliveryService = inject(DeliveryService);
  private readonly destroyRef = inject(DestroyRef);

  readonly statuses = DELIVERY_STATUSES;

  readonly deliveries = signal<Delivery[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly q = signal('');
  readonly status = signal<DeliveryStatus | ''>('');

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.deliveryService
      .list({ status: this.status() || undefined, q: this.q().trim() || undefined })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (deliveries) => {
          this.deliveries.set(deliveries);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(apiErrorMessage(err, 'Could not load deliveries.'));
          this.loading.set(false);
        },
      });
  }

  onSearchInput(event: Event): void {
    this.q.set((event.target as HTMLInputElement).value);
  }

  onStatusChange(event: Event): void {
    this.status.set((event.target as HTMLSelectElement).value as DeliveryStatus | '');
    this.load();
  }

  search(event: Event): void {
    event.preventDefault();
    this.load();
  }

  clearFilters(): void {
    this.q.set('');
    this.status.set('');
    this.load();
  }

  hasFilters(): boolean {
    return this.q().trim().length > 0 || this.status() !== '';
  }

  statusLabel(status: DeliveryStatus): string {
    return STATUS_LABELS[status];
  }

  badgeClass(status: DeliveryStatus): string {
    return STATUS_BADGE_CLASSES[status];
  }

  dotClass(status: DeliveryStatus): string {
    return STATUS_DOT_CLASSES[status];
  }
}

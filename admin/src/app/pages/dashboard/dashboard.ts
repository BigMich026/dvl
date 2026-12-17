import { DatePipe, NgClass } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuditLog } from '../../shared/models/audit.model';
import {
  Delivery,
  DeliveryStatus,
  STATUS_BADGE_CLASSES,
  STATUS_DOT_CLASSES,
  STATUS_LABELS,
} from '../../shared/models/delivery.model';
import { AuditService } from '../../shared/services/audit.service';
import { DeliveryService } from '../../shared/services/delivery.service';
import { apiErrorMessage } from '../../utils/api';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, NgClass, DatePipe],
  templateUrl: './dashboard.html',
})
export class DashboardComponent {
  private readonly deliveryService = inject(DeliveryService);
  private readonly auditService = inject(AuditService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly deliveries = signal<Delivery[]>([]);
  readonly audit = signal<AuditLog[]>([]);

  readonly stats = computed(() => {
    const all = this.deliveries();
    return {
      total: all.length,
      active: all.filter((d) => d.status !== 'DELIVERED' && d.status !== 'EXCEPTION').length,
      delivered: all.filter((d) => d.status === 'DELIVERED').length,
      exceptions: all.filter((d) => d.status === 'EXCEPTION').length,
    };
  });

  readonly recentDeliveries = computed(() => this.deliveries().slice(0, 6));

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      deliveries: this.deliveryService.list(),
      audit: this.auditService.list(8),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ deliveries, audit }) => {
          this.deliveries.set(deliveries);
          this.audit.set(audit);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(apiErrorMessage(err, 'Could not load the dashboard.'));
          this.loading.set(false);
        },
      });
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

  auditSummary(log: AuditLog): string {
    if (!log.details || typeof log.details !== 'object') return '';
    const details = log.details as Record<string, unknown>;
    const preferred = ['trackingNumber', 'email', 'status', 'reason'];
    for (const key of preferred) {
      const value = details[key];
      if (typeof value === 'string' && value) return value;
    }
    return '';
  }
}

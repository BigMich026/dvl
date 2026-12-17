import { DatePipe, JsonPipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuditLog } from '../../shared/models/audit.model';
import { AuditService } from '../../shared/services/audit.service';
import { apiErrorMessage } from '../../utils/api';

@Component({
  selector: 'app-audit',
  imports: [DatePipe, JsonPipe],
  templateUrl: './audit.html',
})
export class AuditComponent {
  private readonly auditService = inject(AuditService);
  private readonly destroyRef = inject(DestroyRef);

  readonly logs = signal<AuditLog[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly q = signal('');

  readonly filtered = computed(() => {
    const term = this.q().trim().toLowerCase();
    if (!term) return this.logs();
    return this.logs().filter((log) => this.searchable(log).includes(term));
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.auditService
      .list(200)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (logs) => {
          this.logs.set(logs);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(apiErrorMessage(err, 'Could not load the audit log.'));
          this.loading.set(false);
        },
      });
  }

  onSearchInput(event: Event): void {
    this.q.set((event.target as HTMLInputElement).value);
  }

  clearSearch(): void {
    this.q.set('');
  }

  private searchable(log: AuditLog): string {
    return [
      log.action,
      log.target ?? '',
      log.user?.email ?? '',
      log.details ? JSON.stringify(log.details) : '',
    ]
      .join(' ')
      .toLowerCase();
  }

  detailsText(log: AuditLog): string {
    if (log.details === null || log.details === undefined) return '';
    return JSON.stringify(log.details);
  }
}

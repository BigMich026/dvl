import { DatePipe, NgClass } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  DeliveryStatus,
  PACKAGE_TYPE_LABELS,
  PackageType,
  SERVICE_TYPE_LABELS,
  ServiceType,
  STATUS_LABELS,
  STATUS_PILL_CLASSES,
  TrackingResult,
} from '../../shared/models/tracking.model';
import { TrackingService } from '../../shared/services/tracking.service';

type TrackState = 'loading' | 'success' | 'not-found' | 'error';

@Component({
  selector: 'app-track',
  imports: [ReactiveFormsModule, DatePipe, NgClass],
  templateUrl: './track.html',
})
export class TrackComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tracking = inject(TrackingService);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<TrackState>('loading');
  readonly result = signal<TrackingResult | null>(null);

  readonly form = this.fb.group({
    trackingId: ['', [Validators.required, Validators.maxLength(64)]],
  });

  constructor() {
    // Re-runs whenever the /track/:trackingNumber param changes (including the
    // "track another package" form below).
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.load((params.get('trackingNumber') ?? '').trim());
    });
  }

  get formInvalid(): boolean {
    const control = this.form.controls.trackingId;
    return control.invalid && (control.touched || control.dirty);
  }

  statusLabel(status: DeliveryStatus): string {
    return STATUS_LABELS[status];
  }

  statusPillClass(status: DeliveryStatus): string {
    return STATUS_PILL_CLASSES[status];
  }

  packageTypeLabel(type: PackageType | null): string {
    return type ? PACKAGE_TYPE_LABELS[type] : '';
  }

  serviceTypeLabel(type: ServiceType | null): string {
    return type ? SERVICE_TYPE_LABELS[type] : '';
  }

  trackAnother(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { trackingId } = this.form.getRawValue();
    const next = trackingId.trim();
    const current = this.result()?.trackingNumber;
    this.form.reset();

    // Navigating to the same URL doesn't re-emit paramMap, so reload explicitly.
    if (current && next.toUpperCase() === current) {
      this.load(next);
      return;
    }
    this.router.navigate(['/track', next]);
  }

  private load(trackingNumber: string): void {
    this.result.set(null);
    this.state.set('loading');

    if (!trackingNumber) {
      this.state.set('not-found');
      return;
    }

    this.tracking.track(trackingNumber).subscribe({
      next: (result) => {
        this.result.set(result);
        this.state.set('success');
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse && err.status === 404) {
          this.state.set('not-found');
          return;
        }
        this.state.set('error');
      },
    });
  }
}

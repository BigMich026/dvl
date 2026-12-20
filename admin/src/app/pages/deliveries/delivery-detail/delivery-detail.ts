import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  CreateEventPayload,
  DELIVERY_STATUSES,
  DeliveryDetail,
  DeliveryEvent,
  DeliveryStatus,
  PACKAGE_TYPES,
  PACKAGE_TYPE_LABELS,
  PackageType,
  SERVICE_TYPES,
  SERVICE_TYPE_LABELS,
  ServiceType,
  STATUS_BADGE_CLASSES,
  STATUS_DOT_CLASSES,
  STATUS_LABELS,
  UpdateDeliveryPayload,
  UpdateEventPayload,
  UpdateOrderPayload,
} from '../../../shared/models/delivery.model';
import { DeliveryService } from '../../../shared/services/delivery.service';
import { apiErrorMessage } from '../../../utils/api';
import { copyToClipboard } from '../../../utils/clipboard';
import { fromDateTimeLocal, toDateTimeLocal } from '../../../utils/datetime';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-delivery-detail',
  imports: [ReactiveFormsModule, NgClass, DatePipe, DecimalPipe, RouterLink],
  templateUrl: './delivery-detail.html',
})
export class DeliveryDetailComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly deliveryService = inject(DeliveryService);
  private readonly destroyRef = inject(DestroyRef);

  readonly statuses = DELIVERY_STATUSES;
  readonly packageTypes = PACKAGE_TYPES;
  readonly serviceTypes = SERVICE_TYPES;
  readonly packageTypeLabels = PACKAGE_TYPE_LABELS;
  readonly serviceTypeLabels = SERVICE_TYPE_LABELS;

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly notFound = signal(false);
  readonly delivery = signal<DeliveryDetail | null>(null);

  readonly updating = signal(false);
  readonly updateError = signal<string | null>(null);
  readonly updateSuccess = signal<string | null>(null);

  // Order details editing
  readonly editingDetails = signal(false);
  readonly savingDetails = signal(false);
  readonly detailsError = signal<string | null>(null);
  readonly detailsSuccess = signal<string | null>(null);

  // Timeline editing
  readonly addingEvent = signal(false);
  readonly editingEventId = signal<string | null>(null);
  readonly deletingEventId = signal<string | null>(null);
  readonly savingEvent = signal(false);
  readonly eventError = signal<string | null>(null);
  readonly eventSuccess = signal<string | null>(null);

  readonly confirmDelete = signal(false);
  readonly deleting = signal(false);
  readonly deleteError = signal<string | null>(null);
  readonly copied = signal(false);

  private deliveryId = '';

  readonly eventsDesc = computed(() => [...(this.delivery()?.events ?? [])].reverse());

  readonly form = this.fb.group({
    status: ['SCHEDULED' as DeliveryStatus],
    currentLocation: [''],
    eta: [''],
    location: [''],
    note: [''],
    eventAt: [''],
  });

  readonly detailsForm = this.fb.group({
    senderName: ['', [Validators.required, Validators.minLength(2)]],
    senderPhone: [''],
    senderEmail: ['', [Validators.pattern(EMAIL_PATTERN)]],
    pickupAddress: ['', [Validators.required]],
    pickupNote: [''],
    receiverName: ['', [Validators.required, Validators.minLength(2)]],
    receiverPhone: [''],
    receiverEmail: ['', [Validators.pattern(EMAIL_PATTERN)]],
    deliveryAddress: ['', [Validators.required]],
    deliveryNote: [''],
    packageDescription: ['', [Validators.required]],
    packageType: ['' as PackageType | ''],
    quantity: ['1'],
    weightKg: [''],
    declaredValue: [''],
    packageNote: [''],
    referenceNumber: [''],
    serviceType: ['' as ServiceType | ''],
  });

  readonly newEventForm = this.fb.group({
    status: ['SCHEDULED' as DeliveryStatus],
    location: [''],
    note: [''],
    createdAt: [''],
  });

  readonly eventForm = this.fb.group({
    status: ['SCHEDULED' as DeliveryStatus],
    location: [''],
    note: [''],
    createdAt: [''],
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.deliveryId = params.get('id') ?? '';
      this.load();
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.notFound.set(false);
    this.updateError.set(null);
    this.updateSuccess.set(null);
    this.editingDetails.set(false);
    this.detailsError.set(null);
    this.detailsSuccess.set(null);
    this.addingEvent.set(false);
    this.editingEventId.set(null);
    this.deletingEventId.set(null);
    this.eventError.set(null);
    this.eventSuccess.set(null);
    this.confirmDelete.set(false);
    this.deleteError.set(null);

    this.deliveryService
      .get(this.deliveryId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detail) => {
          this.applyDetail(detail);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.notFound.set(err?.status === 404);
          this.error.set(apiErrorMessage(err, 'Could not load this delivery.'));
        },
      });
  }

  private applyDetail(detail: DeliveryDetail, options: { syncForm?: boolean } = {}): void {
    this.delivery.set(detail);
    if (options.syncForm === false) return;

    this.form.reset({
      status: detail.status,
      currentLocation: detail.currentLocation ?? '',
      eta: toDateTimeLocal(detail.eta),
      location: '',
      note: '',
      eventAt: '',
    });
  }

  submitUpdate(): void {
    this.updateError.set(null);
    this.updateSuccess.set(null);

    const value = this.form.getRawValue();
    const payload: UpdateDeliveryPayload = {
      status: value.status,
      eta: fromDateTimeLocal(value.eta),
    };
    if (value.currentLocation.trim()) payload.currentLocation = value.currentLocation.trim();
    if (value.location.trim()) payload.location = value.location.trim();
    if (value.note.trim()) payload.note = value.note.trim();
    const eventAt = fromDateTimeLocal(value.eventAt);
    if (eventAt) payload.eventCreatedAt = eventAt;

    this.updating.set(true);

    this.deliveryService
      .update(this.deliveryId, payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.updating.set(false);
          this.updateSuccess.set('Delivery updated successfully.');
          this.refreshDetail();
        },
        error: (err) => {
          this.updating.set(false);
          this.updateError.set(apiErrorMessage(err, 'Could not update the delivery.'));
        },
      });
  }

  // --- Order details editing ---

  startEditDetails(): void {
    const order = this.delivery()?.order;
    if (!order) return;
    this.detailsError.set(null);
    this.detailsSuccess.set(null);
    this.detailsForm.reset({
      senderName: order.senderName,
      senderPhone: order.senderPhone ?? '',
      senderEmail: order.senderEmail ?? '',
      pickupAddress: order.pickupAddress,
      pickupNote: order.pickupNote ?? '',
      receiverName: order.receiverName,
      receiverPhone: order.receiverPhone ?? '',
      receiverEmail: order.receiverEmail ?? '',
      deliveryAddress: order.deliveryAddress,
      deliveryNote: order.deliveryNote ?? '',
      packageDescription: order.packageDescription,
      packageType: order.packageType ?? '',
      quantity: String(order.quantity),
      weightKg: order.weightKg !== null ? String(order.weightKg) : '',
      declaredValue: order.declaredValue !== null ? String(order.declaredValue) : '',
      packageNote: order.packageNote ?? '',
      referenceNumber: order.referenceNumber ?? '',
      serviceType: order.serviceType ?? '',
    });
    this.editingDetails.set(true);
  }

  cancelEditDetails(): void {
    this.editingDetails.set(false);
    this.detailsError.set(null);
  }

  saveDetails(): void {
    this.detailsError.set(null);
    this.detailsSuccess.set(null);
    if (this.detailsForm.invalid) {
      this.detailsForm.markAllAsTouched();
      return;
    }

    const value = this.detailsForm.getRawValue();
    const weightKg = this.parseOptionalNumber(value.weightKg);
    const declaredValue = this.parseOptionalNumber(value.declaredValue);

    const payload: UpdateOrderPayload = {
      senderName: value.senderName.trim(),
      senderPhone: value.senderPhone.trim(),
      senderEmail: value.senderEmail.trim(),
      pickupAddress: value.pickupAddress.trim(),
      pickupNote: value.pickupNote.trim(),
      receiverName: value.receiverName.trim(),
      receiverPhone: value.receiverPhone.trim(),
      receiverEmail: value.receiverEmail.trim(),
      deliveryAddress: value.deliveryAddress.trim(),
      deliveryNote: value.deliveryNote.trim(),
      packageDescription: value.packageDescription.trim(),
      packageType: value.packageType || null,
      quantity: Math.max(1, Math.trunc(Number(value.quantity) || 1)),
      weightKg: weightKg ?? null,
      declaredValue: declaredValue ?? null,
      packageNote: value.packageNote.trim(),
      referenceNumber: value.referenceNumber.trim(),
      serviceType: value.serviceType || null,
    };

    this.savingDetails.set(true);

    this.deliveryService
      .updateOrder(this.deliveryId, payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.savingDetails.set(false);
          this.editingDetails.set(false);
          this.detailsSuccess.set('Shipment details updated.');
          this.refreshDetail();
        },
        error: (err) => {
          this.savingDetails.set(false);
          this.detailsError.set(apiErrorMessage(err, 'Could not update the shipment details.'));
        },
      });
  }

  detailsInvalid(control: keyof typeof this.detailsForm.controls): boolean {
    const ctrl = this.detailsForm.controls[control];
    return ctrl.invalid && ctrl.touched;
  }

  // --- Timeline editing ---

  startAddEvent(): void {
    const d = this.delivery();
    if (!d) return;
    this.eventError.set(null);
    this.eventSuccess.set(null);
    this.editingEventId.set(null);
    this.deletingEventId.set(null);
    this.newEventForm.reset({
      status: d.status,
      location: '',
      note: '',
      createdAt: '',
    });
    this.addingEvent.set(true);
  }

  cancelAddEvent(): void {
    this.addingEvent.set(false);
    this.eventError.set(null);
  }

  saveNewEvent(): void {
    this.eventError.set(null);
    this.eventSuccess.set(null);

    const value = this.newEventForm.getRawValue();
    const payload: CreateEventPayload = { status: value.status };
    if (value.location.trim()) payload.location = value.location.trim();
    if (value.note.trim()) payload.note = value.note.trim();
    const createdAt = fromDateTimeLocal(value.createdAt);
    if (createdAt) payload.createdAt = createdAt;

    this.savingEvent.set(true);

    this.deliveryService
      .addEvent(this.deliveryId, payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.savingEvent.set(false);
          this.addingEvent.set(false);
          this.eventSuccess.set('Timeline event added.');
          this.refreshDetail();
        },
        error: (err) => {
          this.savingEvent.set(false);
          this.eventError.set(apiErrorMessage(err, 'Could not add the timeline event.'));
        },
      });
  }

  startEditEvent(event: DeliveryEvent): void {
    this.eventError.set(null);
    this.eventSuccess.set(null);
    this.addingEvent.set(false);
    this.deletingEventId.set(null);
    this.eventForm.reset({
      status: event.status,
      location: event.location ?? '',
      note: event.note ?? '',
      createdAt: toDateTimeLocal(event.createdAt),
    });
    this.editingEventId.set(event.id);
  }

  cancelEditEvent(): void {
    this.editingEventId.set(null);
    this.eventError.set(null);
  }

  saveEvent(eventId: string): void {
    this.eventError.set(null);
    this.eventSuccess.set(null);

    const value = this.eventForm.getRawValue();
    const payload: UpdateEventPayload = {
      status: value.status,
      location: value.location.trim() || null,
      note: value.note.trim() || null,
    };
    const createdAt = fromDateTimeLocal(value.createdAt);
    if (createdAt) payload.createdAt = createdAt;

    this.savingEvent.set(true);

    this.deliveryService
      .updateEvent(this.deliveryId, eventId, payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.savingEvent.set(false);
          this.editingEventId.set(null);
          this.eventSuccess.set('Timeline event updated.');
          this.refreshDetail();
        },
        error: (err) => {
          this.savingEvent.set(false);
          this.eventError.set(apiErrorMessage(err, 'Could not update the timeline event.'));
        },
      });
  }

  requestDeleteEvent(eventId: string): void {
    this.eventError.set(null);
    this.eventSuccess.set(null);
    this.editingEventId.set(null);
    this.addingEvent.set(false);
    this.deletingEventId.set(eventId);
  }

  cancelDeleteEvent(): void {
    this.deletingEventId.set(null);
  }

  confirmDeleteEvent(eventId: string): void {
    this.eventError.set(null);
    this.eventSuccess.set(null);
    this.savingEvent.set(true);

    this.deliveryService
      .deleteEvent(this.deliveryId, eventId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.savingEvent.set(false);
          this.deletingEventId.set(null);
          this.eventSuccess.set('Timeline event deleted.');
          this.refreshDetail();
        },
        error: (err) => {
          this.savingEvent.set(false);
          this.deletingEventId.set(null);
          this.eventError.set(apiErrorMessage(err, 'Could not delete the timeline event.'));
        },
      });
  }

  private refreshDetail(): void {
    this.deliveryService
      .get(this.deliveryId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detail) => this.applyDetail(detail),
        error: () => {
          // The action already succeeded; keep the current view if the refresh fails.
        },
      });
  }

  deleteDelivery(): void {
    this.deleteError.set(null);
    this.deleting.set(true);

    this.deliveryService
      .remove(this.deliveryId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.deleting.set(false);
          void this.router.navigate(['/deliveries']);
        },
        error: (err) => {
          this.deleting.set(false);
          this.deleteError.set(apiErrorMessage(err, 'Could not delete the delivery.'));
        },
      });
  }

  async copyTracking(): Promise<void> {
    const tracking = this.delivery()?.trackingNumber;
    if (!tracking) return;
    const ok = await copyToClipboard(tracking);
    if (!ok) return;
    this.copied.set(true);
    window.setTimeout(() => this.copied.set(false), 2000);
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

  packageTypeLabel(type: PackageType | null): string {
    return type ? PACKAGE_TYPE_LABELS[type] : 'Not specified';
  }

  serviceTypeLabel(type: ServiceType | null): string {
    return type ? SERVICE_TYPE_LABELS[type] : 'Not specified';
  }

  private parseOptionalNumber(raw: string | number | null | undefined): number | undefined {
    if (raw === null || raw === undefined) return undefined;
    const text = typeof raw === 'number' ? String(raw) : raw.trim();
    if (!text) return undefined;
    const num = Number(text);
    return Number.isFinite(num) ? num : undefined;
  }
}

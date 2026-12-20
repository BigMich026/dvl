import { NgClass } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  CreateOrderPayload,
  DELIVERY_STATUSES,
  DeliveryStatus,
  PACKAGE_TYPES,
  PACKAGE_TYPE_LABELS,
  PackageType,
  SERVICE_TYPES,
  SERVICE_TYPE_LABELS,
  ServiceType,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
} from '../../../shared/models/delivery.model';
import { DeliveryService } from '../../../shared/services/delivery.service';
import { apiErrorMessage } from '../../../utils/api';
import { copyToClipboard } from '../../../utils/clipboard';
import { fromDateTimeLocal } from '../../../utils/datetime';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-order-form',
  imports: [ReactiveFormsModule, NgClass, RouterLink],
  templateUrl: './order-form.html',
})
export class OrderFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly deliveryService = inject(DeliveryService);

  readonly statuses = DELIVERY_STATUSES;
  readonly packageTypes = PACKAGE_TYPES;
  readonly serviceTypes = SERVICE_TYPES;
  readonly packageTypeLabels = PACKAGE_TYPE_LABELS;
  readonly serviceTypeLabels = SERVICE_TYPE_LABELS;

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly created = signal<{
    id: string;
    trackingNumber: string;
    receiverName: string;
  } | null>(null);
  readonly copied = signal(false);

  readonly form = this.fb.group({
    // Sender
    senderName: ['', [Validators.required, Validators.minLength(2)]],
    senderPhone: [''],
    senderEmail: ['', [Validators.pattern(EMAIL_PATTERN)]],
    pickupAddress: ['', [Validators.required]],
    pickupNote: [''],
    // Receiver
    receiverName: ['', [Validators.required, Validators.minLength(2)]],
    receiverPhone: [''],
    receiverEmail: ['', [Validators.pattern(EMAIL_PATTERN)]],
    deliveryAddress: ['', [Validators.required]],
    deliveryNote: [''],
    // Package
    packageDescription: ['', [Validators.required]],
    packageType: ['' as PackageType | ''],
    quantity: ['1', [Validators.min(1)]],
    weightKg: ['', [Validators.min(0)]],
    declaredValue: ['', [Validators.min(0)]],
    packageNote: [''],
    // Shipment + dispatch
    referenceNumber: [''],
    serviceType: ['' as ServiceType | ''],
    currentLocation: [''],
    eta: [''],
    initialStatus: ['SCHEDULED' as DeliveryStatus],
    initialEventAt: [''],
  });

  submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const quantity = Math.max(1, Math.trunc(Number(value.quantity) || 1));
    const weightKg = this.parseOptionalNumber(value.weightKg);
    const declaredValue = this.parseOptionalNumber(value.declaredValue);
    const eta = fromDateTimeLocal(value.eta) ?? undefined;
    const initialEventAt = fromDateTimeLocal(value.initialEventAt) ?? undefined;

    const payload: CreateOrderPayload = {
      senderName: value.senderName.trim(),
      senderPhone: value.senderPhone.trim() || undefined,
      senderEmail: value.senderEmail.trim() || undefined,
      pickupAddress: value.pickupAddress.trim(),
      pickupNote: value.pickupNote.trim() || undefined,
      receiverName: value.receiverName.trim(),
      receiverPhone: value.receiverPhone.trim() || undefined,
      receiverEmail: value.receiverEmail.trim() || undefined,
      deliveryAddress: value.deliveryAddress.trim(),
      deliveryNote: value.deliveryNote.trim() || undefined,
      packageDescription: value.packageDescription.trim(),
      packageType: value.packageType || undefined,
      quantity,
      weightKg: weightKg && weightKg > 0 ? weightKg : undefined,
      declaredValue: declaredValue !== undefined && declaredValue >= 0 ? declaredValue : undefined,
      packageNote: value.packageNote.trim() || undefined,
      referenceNumber: value.referenceNumber.trim() || undefined,
      serviceType: value.serviceType || undefined,
      currentLocation: value.currentLocation.trim() || undefined,
      eta,
      initialStatus: value.initialStatus,
      initialEventAt,
    };

    this.loading.set(true);

    this.deliveryService.createOrder(payload).subscribe({
      next: ({ delivery, order }) => {
        this.loading.set(false);
        this.created.set({
          id: delivery.id,
          trackingNumber: delivery.trackingNumber,
          receiverName: order.receiverName,
        });
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(err, 'Could not create the delivery order.'));
      },
    });
  }

  createAnother(): void {
    this.created.set(null);
    this.error.set(null);
    this.copied.set(false);
    this.form.reset({
      senderName: '',
      senderPhone: '',
      senderEmail: '',
      pickupAddress: '',
      pickupNote: '',
      receiverName: '',
      receiverPhone: '',
      receiverEmail: '',
      deliveryAddress: '',
      deliveryNote: '',
      packageDescription: '',
      packageType: '',
      quantity: '1',
      weightKg: '',
      declaredValue: '',
      packageNote: '',
      referenceNumber: '',
      serviceType: '',
      currentLocation: '',
      eta: '',
      initialStatus: 'SCHEDULED',
      initialEventAt: '',
    });
  }

  async copyTracking(trackingNumber: string): Promise<void> {
    const ok = await copyToClipboard(trackingNumber);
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

  invalid(control: keyof typeof this.form.controls): boolean {
    const ctrl = this.form.controls[control];
    return ctrl.invalid && ctrl.touched;
  }

  private parseOptionalNumber(raw: string | number | null | undefined): number | undefined {
    if (raw === null || raw === undefined) return undefined;
    const text = typeof raw === 'number' ? String(raw) : raw.trim();
    if (!text) return undefined;
    const num = Number(text);
    return Number.isFinite(num) ? num : undefined;
  }
}

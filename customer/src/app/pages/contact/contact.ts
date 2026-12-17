import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TrackingService } from '../../shared/services/tracking.service';
import { apiErrorMessage } from '../../utils/api-error';

interface Feedback {
  type: 'success' | 'error';
  message: string;
}

@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule],
  templateUrl: './contact.html',
})
export class ContactComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly tracking = inject(TrackingService);

  readonly submitting = signal(false);
  readonly feedback = signal<Feedback | null>(null);

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(200)]],
    message: ['', [Validators.required, Validators.maxLength(5000)]],
  });

  invalid(name: 'name' | 'email' | 'message'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  submit(): void {
    this.feedback.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.tracking.sendContact(this.form.getRawValue()).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.form.reset();
        this.feedback.set({
          type: 'success',
          message: res.message ?? 'Form submitted successfully!',
        });
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        this.feedback.set({
          type: 'error',
          message: apiErrorMessage(
            err,
            'Something went wrong while sending your message. Please try again.',
          ),
        });
      },
    });
  }
}

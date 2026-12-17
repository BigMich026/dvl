import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [ReactiveFormsModule],
  templateUrl: './not-found.html',
})
export class NotFoundComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);

  readonly form = this.fb.group({
    trackingId: ['', [Validators.required, Validators.maxLength(64)]],
  });

  get trackingInvalid(): boolean {
    const control = this.form.controls.trackingId;
    return control.invalid && (control.touched || control.dirty);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { trackingId } = this.form.getRawValue();
    this.router.navigate(['/track', trackingId.trim()]);
  }
}

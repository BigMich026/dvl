import { NgClass } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { InviteAcceptResult } from '../../shared/models/auth.model';
import { AuthService } from '../../shared/services/auth.service';
import { apiErrorMessage } from '../../utils/api';
import { copyToClipboard } from '../../utils/clipboard';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password && confirm && password !== confirm ? { mismatch: true } : null;
}

@Component({
  selector: 'app-accept-invite',
  imports: [ReactiveFormsModule, NgClass, RouterLink],
  templateUrl: './accept-invite.html',
})
export class AcceptInviteComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  readonly token = signal('');
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly result = signal<InviteAcceptResult | null>(null);
  readonly copiedField = signal<'secret' | 'uri' | null>(null);

  readonly hasToken = computed(() => this.token().length > 0);

  readonly form = this.fb.group(
    {
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.token.set(params.get('token')?.trim() ?? '');
    });
  }

  submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { password } = this.form.getRawValue();
    this.loading.set(true);

    this.auth.acceptInvite(this.token(), password).subscribe({
      next: (result) => {
        this.loading.set(false);
        this.result.set(result);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(err, 'Could not accept the invite. It may have expired.'));
      },
    });
  }

  async copy(field: 'secret' | 'uri', value: string): Promise<void> {
    const ok = await copyToClipboard(value);
    if (!ok) return;
    this.copiedField.set(field);
    window.setTimeout(() => {
      if (this.copiedField() === field) this.copiedField.set(null);
    }, 2000);
  }

  fieldInvalid(control: 'password' | 'confirmPassword'): boolean {
    const ctrl = this.form.controls[control];
    if (!ctrl.invalid || !ctrl.touched) return false;
    // Don't flag the confirm field for the group-level mismatch until it has been touched.
    return control === 'confirmPassword'
      ? ctrl.hasError('required') || this.form.hasError('mismatch')
      : true;
  }
}

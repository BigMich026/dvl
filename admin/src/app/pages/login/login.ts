import { NgClass } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../shared/services/auth.service';
import { apiErrorMessage } from '../../utils/api';

type LoginStep = 'credentials' | 'totp';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, NgClass, RouterLink],
  templateUrl: './login.html',
})
export class LoginComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly step = signal<LoginStep>('credentials');
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly email = signal('');
  readonly currentYear = new Date().getFullYear();

  private challengeToken = '';

  readonly credentialsForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  readonly totpForm = this.fb.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  submitCredentials(): void {
    this.error.set(null);
    if (this.credentialsForm.invalid) {
      this.credentialsForm.markAllAsTouched();
      return;
    }

    const { email, password } = this.credentialsForm.getRawValue();
    this.loading.set(true);

    this.auth.login(email.trim(), password).subscribe({
      next: (result) => {
        this.loading.set(false);
        if (!result.mfaRequired) {
          void this.router.navigate(['/dashboard']);
          return;
        }
        this.challengeToken = result.challengeToken;
        this.email.set(email.trim());
        this.totpForm.reset();
        this.step.set('totp');
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(err, 'Invalid email or password.'));
      },
    });
  }

  submitTotp(): void {
    this.error.set(null);
    if (this.totpForm.invalid) {
      this.totpForm.markAllAsTouched();
      return;
    }

    const { code } = this.totpForm.getRawValue();
    this.loading.set(true);

    this.auth.verifyTotp(this.challengeToken, code).subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(err, 'Invalid authentication code.'));
      },
    });
  }

  backToCredentials(): void {
    this.error.set(null);
    this.challengeToken = '';
    this.step.set('credentials');
  }

  fieldInvalid(form: 'credentials' | 'totp', control: string): boolean {
    const ctrl = form === 'credentials' ? this.credentialsForm.get(control) : this.totpForm.get(control);
    return !!ctrl && ctrl.invalid && ctrl.touched;
  }
}

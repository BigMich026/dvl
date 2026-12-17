import { DatePipe, NgClass } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Role, ROLE_LABELS } from '../../shared/models/auth.model';
import { CreatedInvite } from '../../shared/models/invite.model';
import { InviteService } from '../../shared/services/invite.service';
import { apiErrorMessage } from '../../utils/api';
import { copyToClipboard } from '../../utils/clipboard';

@Component({
  selector: 'app-invites',
  imports: [ReactiveFormsModule, NgClass, DatePipe],
  templateUrl: './invites.html',
})
export class InvitesComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly inviteService = inject(InviteService);

  readonly roles: Role[] = ['STAFF', 'ADMIN'];
  readonly roleLabels = ROLE_LABELS;

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly created = signal<CreatedInvite | null>(null);
  readonly copied = signal(false);

  readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    role: ['STAFF' as Role],
  });

  submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, role } = this.form.getRawValue();
    this.loading.set(true);

    this.inviteService.create(email.trim(), role).subscribe({
      next: (invite) => {
        this.loading.set(false);
        this.created.set(invite);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(err, 'Could not create the invite.'));
      },
    });
  }

  inviteLink(invite: CreatedInvite): string {
    return `${window.location.origin}/accept-invite?token=${encodeURIComponent(invite.token)}`;
  }

  async copyLink(invite: CreatedInvite): Promise<void> {
    const ok = await copyToClipboard(this.inviteLink(invite));
    if (!ok) return;
    this.copied.set(true);
    window.setTimeout(() => this.copied.set(false), 2000);
  }

  createAnother(): void {
    this.created.set(null);
    this.error.set(null);
    this.copied.set(false);
    this.form.reset({ email: '', role: 'STAFF' });
  }

  emailInvalid(): boolean {
    const ctrl = this.form.controls.email;
    return ctrl.invalid && ctrl.touched;
  }
}

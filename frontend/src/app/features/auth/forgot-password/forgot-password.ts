import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { TranslationService } from '../../../core/i18n/translation.service';
import { Icon } from '../../../shared/components/icon/icon';

/** Seconds before "Send again" is offered (the API also ignores faster repeats). */
const RESEND_DELAY_SECONDS = 60;

/**
 * "Forgot password": asks for the user ID and requests a reset link by
 * e-mail. The confirmation reads the same whether or not the account exists,
 * matching the API, so the page cannot be used to discover user IDs.
 */
@Component({
  selector: 'cbt-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, Icon, TranslatePipe],
  templateUrl: './forgot-password.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPassword {
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(TranslationService);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    // Carried over from the sign-in form when the user had typed it there.
    loginId: [this.initialLoginId(), [Validators.required, Validators.maxLength(100)]],
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  /** The user ID the link was requested for; set once the request is accepted. */
  protected readonly sentTo = signal<string | null>(null);
  /** Seconds until "Send again" is available. */
  protected readonly resendIn = signal(0);

  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  protected submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    const loginId = this.form.controls.loginId.value.trim();
    this.submitting.set(true);
    this.error.set(null);

    this.auth.requestPasswordReset(loginId, this.i18n.language()).subscribe({
      next: () => {
        this.submitting.set(false);
        this.sentTo.set(loginId);
        this.startResendCountdown();
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        const status = error instanceof HttpErrorResponse ? error.status : -1;
        this.error.set(
          status === 429
            ? 'Too many attempts. Please wait a few minutes and try again.'
            : status === 0
              ? 'The server could not be reached. Check your connection and try again.'
              : 'Something went wrong. Please try again.',
        );
      },
    });
  }

  /** Back to the form, e.g. to correct a mistyped user ID. */
  protected useDifferentId(): void {
    this.sentTo.set(null);
    this.error.set(null);
  }

  private startResendCountdown(): void {
    clearInterval(this.timer);
    this.resendIn.set(RESEND_DELAY_SECONDS);
    this.timer = setInterval(() => {
      this.resendIn.update((seconds) => Math.max(0, seconds - 1));
      if (this.resendIn() === 0) {
        clearInterval(this.timer);
      }
    }, 1000);
  }

  private initialLoginId(): string {
    const state = inject(Router).currentNavigation()?.extras.state ?? history.state;
    const loginId = (state as { loginId?: unknown } | null)?.loginId;
    return typeof loginId === 'string' ? loginId : '';
  }
}

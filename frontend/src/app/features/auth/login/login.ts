import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

/**
 * Sign-in form. Shown inside AuthLayout, which provides the photo hero and
 * the language switch; links to the forgot-password page.
 */
@Component({
  selector: 'cbt-login',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe],
  templateUrl: './login.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Query parameters (component input binding). */
  readonly returnUrl = input<string>();
  readonly expired = input<string>();
  /** Set after a successful password reset (?reset=1). */
  readonly reset = input<string>();

  protected readonly form = inject(FormBuilder).nonNullable.group({
    loginId: ['', [Validators.required, Validators.maxLength(100)]],
    password: ['', [Validators.required, Validators.maxLength(200)]],
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly passwordChanged = computed(() => this.reset() === '1');

  protected submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        // Only follow in-app return URLs, never an absolute address.
        const target = this.returnUrl()?.startsWith('/') && !this.returnUrl()?.startsWith('//') ? this.returnUrl()! : '/';
        void this.router.navigateByUrl(target);
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        const status = error instanceof HttpErrorResponse ? error.status : -1;
        this.error.set(
          status === 401 || status === 400
            ? 'Invalid user ID or password.'
            : status === 429
              ? 'Too many attempts. Please wait a few minutes and try again.'
              : status === 0
              ? 'The server could not be reached. Check your connection and try again.'
              : 'Something went wrong. Please try again.',
        );
      },
    });
  }
}

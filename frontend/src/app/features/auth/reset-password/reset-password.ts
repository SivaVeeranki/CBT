import { Location } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { Icon } from '../../../shared/components/icon/icon';
import { PASSWORD_RULES, meetsPasswordPolicy } from '../../../shared/utils/password-policy';

type PageState = 'checking' | 'invalid' | 'form';

/** Rules that can be checked while typing (the user ID is not known on this page). */
const LIVE_RULES = PASSWORD_RULES.slice(0, 2);
const USER_ID_RULE = PASSWORD_RULES[2];

/** Form-level validator: the confirmation must repeat the new password. */
function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const { password, confirm } = group.value as { password: string; confirm: string };
  return confirm && password !== confirm ? { mismatch: true } : null;
}

/**
 * Opened from the link in the reset e-mail (`/reset-password?token=…`).
 * The token is checked first so an expired link says so straight away,
 * instead of after the user has typed a new password.
 */
@Component({
  selector: 'cbt-reset-password',
  imports: [ReactiveFormsModule, RouterLink, Icon, TranslatePipe],
  templateUrl: './reset-password.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPassword implements OnInit {
  /** From the query string, bound by withComponentInputBinding. */
  readonly token = input<string>();

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      password: ['', [Validators.required, (c: AbstractControl) => (meetsPasswordPolicy(c.value) ? null : { policy: true })]],
      confirm: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );

  protected readonly state = signal<PageState>('checking');
  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  /** Messages from the API (policy failures or an unexpected error). */
  protected readonly errors = signal<string[]>([]);

  protected readonly liveRules = LIVE_RULES;
  protected readonly userIdRule = USER_ID_RULE;
  private readonly password = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  /** Pass/fail of each live rule for the password being typed. */
  protected readonly ruleResults = computed(() => LIVE_RULES.map((rule) => rule.passes(this.password(), '')));

  /** Kept here once read so the token can be removed from the address bar. */
  private resetToken = '';

  ngOnInit(): void {
    this.resetToken = this.token()?.trim() ?? '';
    // Keep the token out of the browser history and out of screenshots.
    this.location.replaceState('/reset-password');

    if (!this.resetToken) {
      this.state.set('invalid');
      return;
    }
    this.auth.checkResetToken(this.resetToken).subscribe({
      next: (status) => this.state.set(status.valid ? 'form' : 'invalid'),
      // If the check itself fails, let the user try; submitting gives the real answer.
      error: () => this.state.set('form'),
    });
  }

  protected toggleShowPassword(): void {
    this.showPassword.update((shown) => !shown);
  }

  protected submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.errors.set([]);

    this.auth.resetPassword(this.resetToken, this.form.controls.password.value).subscribe({
      next: () => {
        this.submitting.set(false);
        this.router.navigate(['/login'], { queryParams: { reset: 1 }, replaceUrl: true });
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.handleError(error);
      },
    });
  }

  private handleError(error: unknown): void {
    if (!(error instanceof HttpErrorResponse)) {
      this.errors.set(['Something went wrong. Please try again.']);
      return;
    }
    const fieldErrors = (error.error?.errors ?? {}) as Record<string, string[]>;
    if (error.status === 400 && fieldErrors['token']) {
      this.state.set('invalid');
    } else if (error.status === 400 && fieldErrors['newPassword']) {
      this.errors.set(fieldErrors['newPassword']);
    } else if (error.status === 429) {
      this.errors.set(['Too many attempts. Please wait a few minutes and try again.']);
    } else if (error.status === 0) {
      this.errors.set(['The server could not be reached. Check your connection and try again.']);
    } else {
      this.errors.set(['Something went wrong. Please try again.']);
    }
  }
}

import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { AppConfigService } from '../config/app-config.service';
import { SILENT_ERRORS } from '../http/http-context';
import { LoginRequest, LoginResponse, ResetTokenStatus, UserProfile, UserRole } from '../models/auth.models';

interface StoredSession {
  token: string;
  expiresAt: number;
  user: UserProfile;
}

const STORAGE_KEY = 'ihi-cbt.session';

/**
 * Holds the signed-in user and the JWT access token.
 *
 * The session is kept in sessionStorage so it survives a page refresh but not
 * closing the browser, which suits shared workshop terminals.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);
  private readonly router = inject(Router);

  private readonly session = signal<StoredSession | null>(this.restore());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly role = computed<UserRole | null>(() => this.user()?.role ?? null);
  readonly isAuthenticated = computed(() => this.session() !== null);
  readonly isAdmin = computed(() => this.role() === 'Admin');
  readonly isEngineer = computed(() => this.role() === 'Engineer');
  /** Managers and admins can edit training content. */
  readonly canEditContent = computed(() => this.role() === 'Admin' || this.role() === 'Manager');

  /** Current token, or null once it has expired. */
  get token(): string | null {
    const current = this.session();
    if (!current) {
      return null;
    }
    if (current.expiresAt <= Date.now()) {
      this.clear();
      return null;
    }
    return current.token;
  }

  login(request: LoginRequest): Observable<LoginResponse> {
    // The sign-in form shows its own error messages.
    const context = new HttpContext().set(SILENT_ERRORS, true);
    return this.http.post<LoginResponse>(this.config.api('auth/login'), request, { context }).pipe(
      tap((response) => {
        const session: StoredSession = {
          token: response.accessToken,
          expiresAt: Date.parse(response.expiresAtUtc),
          user: response.user,
        };
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
        this.session.set(session);
      }),
    );
  }

  // ------------------------------------------------------------ password reset
  // The pages show their own messages, so these requests skip the error toast.

  /** Asks the API to e-mail a reset link. Succeeds whether or not the account exists. */
  requestPasswordReset(loginId: string, language: string): Observable<void> {
    return this.http.post<void>(this.config.api('auth/forgot-password'), { loginId, language }, { context: this.silent() });
  }

  /** Whether the token from a reset link can still be used. */
  checkResetToken(token: string): Observable<ResetTokenStatus> {
    return this.http.post<ResetTokenStatus>(this.config.api('auth/reset-password/check'), { token }, { context: this.silent() });
  }

  /** Sets a new password with the token from a reset link. */
  resetPassword(token: string, newPassword: string): Observable<void> {
    return this.http.post<void>(this.config.api('auth/reset-password'), { token, newPassword }, { context: this.silent() });
  }

  logout(): void {
    this.clear();
    void this.router.navigate(['/login']);
  }

  /** Ends the session after the API rejected the token. */
  handleUnauthorized(): void {
    if (this.session()) {
      this.clear();
      void this.router.navigate(['/login'], { queryParams: { expired: 1 } });
    }
  }

  hasRole(...roles: UserRole[]): boolean {
    const role = this.role();
    return role !== null && roles.includes(role);
  }

  private silent(): HttpContext {
    return new HttpContext().set(SILENT_ERRORS, true);
  }

  private clear(): void {
    sessionStorage.removeItem(STORAGE_KEY);
    this.session.set(null);
  }

  private restore(): StoredSession | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      const stored = raw ? (JSON.parse(raw) as StoredSession) : null;
      return stored && stored.expiresAt > Date.now() ? stored : null;
    } catch {
      return null;
    }
  }
}

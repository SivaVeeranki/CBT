import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { UserRole } from '../models/auth.models';
import { AuthService } from './auth.service';

/** Allows signed-in users; others go to the sign-in page. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() || inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Keeps signed-in users away from the sign-in page. */
export const guestGuard: CanActivateFn = () =>
  !inject(AuthService).isAuthenticated() || inject(Router).createUrlTree(['/']);

/** Allows only the given roles; others return to the training library. */
export function roleGuard(...roles: UserRole[]): CanActivateFn {
  return () => inject(AuthService).hasRole(...roles) || inject(Router).createUrlTree(['/']);
}

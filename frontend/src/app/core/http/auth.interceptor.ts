import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

import { AppConfigService } from '../config/app-config.service';
import { AuthService } from '../auth/auth.service';

/** Adds the bearer token to requests sent to the CBT API (and nowhere else). */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const apiBase = inject(AppConfigService).value.apiBaseUrl;
  const token = inject(AuthService).token;

  if (!token || !request.url.startsWith(apiBase)) {
    return next(request);
  }
  return next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};

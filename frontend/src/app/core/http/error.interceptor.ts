import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { TranslationService } from '../i18n/translation.service';
import { problemMessage } from '../models/problem-details';
import { ToastService } from '../ui/toast.service';
import { SILENT_ERRORS } from './http-context';

/** Central API error handling: session expiry and a readable toast. */
export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const toast = inject(ToastService);
  const i18n = inject(TranslationService);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        if (error.status === 401 && !request.url.endsWith('/auth/login')) {
          auth.handleUnauthorized();
        } else if (!request.context.get(SILENT_ERRORS)) {
          toast.error(describe(error, i18n));
        }
      }
      return throwError(() => error);
    }),
  );
};

function describe(error: HttpErrorResponse, i18n: TranslationService): string {
  if (error.status === 0) {
    return i18n.t('The server could not be reached. Check your connection and try again.');
  }
  if (error.status === 403) {
    return i18n.t('You do not have permission to do this.');
  }
  return problemMessage(error.error, i18n.t('Something went wrong. Please try again.'));
}

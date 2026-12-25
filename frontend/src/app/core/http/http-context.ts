import { HttpContextToken } from '@angular/common/http';

/**
 * Set on a request to handle its errors in the calling code instead of
 * showing the default error toast (e.g. the sign-in form shows its own message).
 */
export const SILENT_ERRORS = new HttpContextToken<boolean>(() => false);

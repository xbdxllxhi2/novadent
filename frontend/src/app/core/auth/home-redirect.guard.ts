import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';

/** `/` has no page of its own: doctors land on their day, reception on the desk, others on patients,
 * and an account that only administers on the settings. */
export const homeRedirectGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  if (auth.doctorId() && auth.can('consultation.write')) return router.createUrlTree(['/my-day']);
  if (auth.can('reception.read')) return router.createUrlTree(['/reception']);
  return router.createUrlTree([auth.can('patient.read') ? '/patients' : '/settings']);
};

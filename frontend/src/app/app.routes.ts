import { CanMatchFn, Routes } from '@angular/router';

import { authGuard, guestGuard, roleGuard } from './core/auth/auth.guards';
import { Shell } from './layout/shell/shell';

/**
 * The signed-out pages hang off a path-less parent so the layout (and its
 * hero animation) stays put while moving between them. An empty-path parent
 * would otherwise also claim "/" with an empty outlet, so it only matches
 * when there is a page segment for one of its children to take.
 */
const hasPageSegment: CanMatchFn = (_route, segments) => segments.length > 0;

/**
 * Pages are lazy loaded so the Three.js viewer is only downloaded when a
 * training is opened.
 */
export const routes: Routes = [
  {
    // Signed-out pages share the photo hero and the language switch.
    path: '',
    canMatch: [hasPageSegment],
    loadComponent: () => import('./features/auth/auth-layout/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: 'login',
        canActivate: [guestGuard],
        title: 'Sign In · IHI CBT',
        loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
      },
      {
        path: 'forgot-password',
        canActivate: [guestGuard],
        title: 'Forgot Password · IHI CBT',
        loadComponent: () => import('./features/auth/forgot-password/forgot-password').then((m) => m.ForgotPassword),
      },
      {
        // No guard: a signed-in user may still open a reset link from their e-mail.
        path: 'reset-password',
        title: 'Reset Password · IHI CBT',
        loadComponent: () => import('./features/auth/reset-password/reset-password').then((m) => m.ResetPassword),
      },
    ],
  },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Trainings · IHI CBT',
        loadComponent: () => import('./features/library/library').then((m) => m.Library),
      },
      {
        path: 'trainings/:id',
        title: 'Training · IHI CBT',
        loadComponent: () => import('./features/viewer/viewer').then((m) => m.Viewer),
      },
      {
        path: 'trainings/:id/preview',
        canActivate: [roleGuard('Manager', 'Admin')],
        data: { preview: true },
        title: 'Training Preview · IHI CBT',
        loadComponent: () => import('./features/viewer/viewer').then((m) => m.Viewer),
      },
      {
        path: 'trainings/:id/manage',
        canActivate: [roleGuard('Manager', 'Admin')],
        title: 'Manage Training · IHI CBT',
        loadComponent: () => import('./features/manage/manage').then((m) => m.Manage),
      },
      {
        path: 'master-data',
        canActivate: [roleGuard('Admin')],
        title: 'Master Data · IHI CBT',
        loadComponent: () => import('./features/master-data/master-data').then((m) => m.MasterData),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];

import { Route } from '@angular/router';
import { AUTH_ROUTE_PATHS } from './auth.link';

const authRoutes: Route[] = [
  {
    path: '',
    loadComponent: () => import('../../components/auth-layout/auth-layout.component'),
    children: [
      {
        path: AUTH_ROUTE_PATHS.login,
        title: 'Sign in · Vacancy Tracker',
        loadComponent: () => import('./login/login.component'),
      },
      {
        path: AUTH_ROUTE_PATHS.register,
        title: 'Create account · Vacancy Tracker',
        loadComponent: () => import('./register/register.component'),
      },
      {
        path: AUTH_ROUTE_PATHS.forgotPassword,
        title: 'Reset password · Vacancy Tracker',
        loadComponent: () => import('./forgot-password/forgot-password.component'),
      },
      {
        path: AUTH_ROUTE_PATHS.resetPassword,
        title: 'New password · Vacancy Tracker',
        loadComponent: () => import('./reset-password/reset-password.component'),
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: AUTH_ROUTE_PATHS.login,
      },
    ],
  },
];

export default authRoutes;

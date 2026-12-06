import { Route } from '@angular/router';
import { AUTH_PATH } from './auth.link';

const authRoutes: Route[] = [
  {
    path: '',
    loadComponent: () => import('../../components/auth-layout/auth-layout.component'),
    children: [
      {
        path: AUTH_PATH.login,
        title: 'Sign in · Vacancy Tracker',
        loadComponent: () => import('./login/login.component'),
      },
      {
        path: AUTH_PATH.register,
        title: 'Create account · Vacancy Tracker',
        loadComponent: () => import('./register/register.component'),
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: AUTH_PATH.login,
      },
    ],
  },
];

export default authRoutes;

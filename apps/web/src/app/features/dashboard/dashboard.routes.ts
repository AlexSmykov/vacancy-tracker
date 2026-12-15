import { Route } from '@angular/router';

const dashboardRoutes: Route[] = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Dashboard · Vacancy Tracker',
    loadComponent: () => import('./dashboard.component'),
  },
];

export default dashboardRoutes;

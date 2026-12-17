import { Routes } from '@angular/router';
import { MainLayoutComponent } from './layouts/main-layout/main-layout';
import { authGuard, guestGuard } from './shared/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login').then((m) => m.LoginComponent),
  },
  {
    path: 'accept-invite',
    loadComponent: () =>
      import('./pages/accept-invite/accept-invite').then((m) => m.AcceptInviteComponent),
  },
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.DashboardComponent),
      },
      {
        path: 'deliveries',
        loadComponent: () =>
          import('./pages/deliveries/delivery-list/delivery-list').then((m) => m.DeliveryListComponent),
      },
      {
        path: 'deliveries/new',
        loadComponent: () =>
          import('./pages/deliveries/order-form/order-form').then((m) => m.OrderFormComponent),
      },
      {
        path: 'deliveries/:id',
        loadComponent: () =>
          import('./pages/deliveries/delivery-detail/delivery-detail').then(
            (m) => m.DeliveryDetailComponent,
          ),
      },
      {
        path: 'invites',
        loadComponent: () => import('./pages/invites/invites').then((m) => m.InvitesComponent),
      },
      {
        path: 'audit',
        loadComponent: () => import('./pages/audit/audit').then((m) => m.AuditComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];

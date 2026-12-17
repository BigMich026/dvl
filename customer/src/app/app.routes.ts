import { Routes } from '@angular/router';
import { MainLayoutComponent } from './layouts/main-layout/main-layout';

export const routes: Routes = [
  // Legacy links used /track?trackingId=... — send those back to the home form.
  { path: 'track', redirectTo: '', pathMatch: 'full' },

  {
    path: '',
    component: MainLayoutComponent,
    children: [
      {
        path: '',
        loadComponent: () => import('./pages/home/home').then((m) => m.HomeComponent),
      },
      {
        path: 'track/:trackingNumber',
        loadComponent: () => import('./pages/track/track').then((m) => m.TrackComponent),
      },
      {
        path: 'about',
        loadComponent: () => import('./pages/about/about').then((m) => m.AboutComponent),
      },
      {
        path: 'contact',
        loadComponent: () => import('./pages/contact/contact').then((m) => m.ContactComponent),
      },
      {
        path: '**',
        loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFoundComponent),
      },
    ],
  },
];


import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth-guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login/login').then(
        m => m.Login
      )
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./shared/main-layout/main-layout').then(
        m => m.MainLayout
      ),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'in-house'
      },
      {
        path: 'in-house',
        loadComponent: () =>
          import('./features/reservations/in-house/in-house').then(
            m => m.InHouseComponent
          )
      },
      {
        path: 'search',
        loadComponent: () =>
          import('./features/search/search').then(m => m.SearchComponent)
      },
      {
        path: 'guests',
        loadComponent: () => import('./features/guests/guests').then(m => m.Guests)
      },
      {
        path: 'groups',
        loadComponent: () => import('./features/groups/groups').then(m => m.Groups)
      },
      {
        path: 'finance',
        loadComponent: () =>
          import('./features/finance/finance').then(m => m.Finance)
      },
      {
        path: 'hotel',
        loadComponent: () => import('./features/hotel-settings/hotel-settings').then(m => m.HotelSettings)
      },
      {
        path: 'pricing',
        loadComponent: () => import('./features/pricing-settings/pricing-settings').then(m => m.PricingSettings)
      },
      {
        path: 'housekeeping',
        loadComponent: () => import('./features/housekeeping/housekeeping').then(m => m.Housekeeping)
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/reports/reports').then(m => m.Reports)
      },
      {
        path: 'hotel-grid',
        loadComponent: () =>
          import('./features/hotel-grid/hotel-grid').then(
            m => m.HotelGrid
          )
      },
      {
        path: 'reservations/check-in',
        loadComponent: () =>
          import('./features/reservations/check-in/check-in').then(
            m => m.CheckIn
          )
      },
      {
        path: 'reservations/check-out',
        loadComponent: () =>
          import('./features/reservations/check-out/check-out').then(
            m => m.CheckOut
          )
      },
      {
        path: 'reservations/new',
        loadComponent: () =>
          import('./features/reservation-details/reservation-details').then(
            m => m.ReservationDetails
          )
      },
      {
        path: 'reservations/:id',
        loadComponent: () =>
          import('./features/reservation-details/reservation-details').then(
            m => m.ReservationDetails
          )
      }
    ]
  },
  {
    path: '**',
    redirectTo: ''
  }
];

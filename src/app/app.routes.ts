
import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth-guard';
import { inject } from '@angular/core';
import { MeService } from './core/services/me.service';
import { catchError, map, of } from 'rxjs';

const canManageHotelUsers = () => inject(MeService).getMe().pipe(
  map(me => me.role === 'ADMIN' || me.role === 'HOTEL_ADMIN' || Boolean(me.permissions?.includes('USERS_MANAGE'))),
  catchError(() => of(false))
);

const reservationTabRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'reservation' },
  { path: 'reservation', data: { preserveTabState: true }, loadComponent: () => import('./features/reservation-details/tabs/reservation-tab/reservation-tab').then(m => m.ReservationTab) },
  { path: 'profiles', data: { preserveTabState: true }, loadComponent: () => import('./features/reservation-details/tabs/profiles-tab/profiles-tab').then(m => m.ProfilesTab) },
  { path: 'accrual', data: { preserveTabState: true }, loadComponent: () => import('./features/reservation-details/tabs/accrual-tab/accrual-tab').then(m => m.AccrualTab) },
  { path: 'registration-form', data: { preserveTabState: true }, loadComponent: () => import('./features/reservation-details/tabs/registration-form-tab/registration-form-tab').then(m => m.RegistrationFormTab) },
  { path: 'confirmation', data: { preserveTabState: true }, loadComponent: () => import('./features/reservation-details/tabs/confirmation-tab/confirmation-tab').then(m => m.ConfirmationTab) },
  { path: 'key-cards', data: { preserveTabState: true }, loadComponent: () => import('./features/reservation-details/tabs/key-cards-tab/key-cards-tab').then(m => m.KeyCardsTab) }
];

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
        loadComponent: () => import('./features/groups/groups').then(m => m.Groups),
        children: [
          { path: '', loadComponent: () => import('./features/groups/tabs/group-card-tab/group-card-tab').then(m => m.GroupCardTab) },
          { path: ':id', children: [
            { path: '', pathMatch: 'full', redirectTo: 'group-card' },
            { path: 'group-card', data: { preserveTabState: true }, loadComponent: () => import('./features/groups/tabs/group-card-tab/group-card-tab').then(m => m.GroupCardTab) },
            { path: 'accrual-transfer', data: { preserveTabState: true }, loadComponent: () => import('./features/groups/tabs/accrual-transfer-tab/accrual-transfer-tab').then(m => m.AccrualTransferTab) },
            { path: 'accruals', data: { preserveTabState: true }, loadComponent: () => import('./features/groups/tabs/accruals-tab/accruals-tab').then(m => m.AccrualsTab) },
            { path: 'confirmation', data: { preserveTabState: true }, loadComponent: () => import('./features/groups/tabs/confirmation-tab/confirmation-tab').then(m => m.ConfirmationTab) },
            { path: 'cancellation', data: { preserveTabState: true }, loadComponent: () => import('./features/groups/tabs/cancellation-tab/cancellation-tab').then(m => m.CancellationTab) },
            { path: 'registration-cards', data: { preserveTabState: true }, loadComponent: () => import('./features/groups/tabs/registration-cards-tab/registration-cards-tab').then(m => m.RegistrationCardsTab) },
            { path: 'guests', data: { preserveTabState: true }, loadComponent: () => import('./features/groups/tabs/guests-tab/guests-tab').then(m => m.GuestsTab) },
            { path: 'key-management', data: { preserveTabState: true }, loadComponent: () => import('./features/groups/tabs/key-management-tab/key-management-tab').then(m => m.KeyManagementTab) },
            { path: 'events', data: { preserveTabState: true }, loadComponent: () => import('./features/groups/tabs/events-tab/events-tab').then(m => m.EventsTab) }
          ] }
        ]
      },
      {
        path: 'finance',
        loadComponent: () =>
          import('./features/finance/finance').then(m => m.Finance)
      },
      {
        path: 'hotel',
        loadComponent: () => import('./features/hotel-settings/hotel-settings').then(m => m.HotelSettings),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'information' },
          { path: 'information', data: { preserveTabState: true }, loadComponent: () => import('./features/hotel-settings/tabs/hotel-information-tab/hotel-information-tab').then(m => m.HotelInformationTab) },
          { path: 'rooms', data: { preserveTabState: true }, loadComponent: () => import('./features/hotel-settings/tabs/rooms-tab/rooms-tab').then(m => m.RoomsTab) },
          { path: 'users', data: { preserveTabState: true }, canActivate: [canManageHotelUsers], loadComponent: () => import('./features/hotel-settings/tabs/users-tab/users-tab').then(m => m.UsersTab) }
        ]
      },
      {
        path: 'pricing',
        loadComponent: () => import('./features/pricing-settings/pricing-settings').then(m => m.PricingSettings),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'rates' },
          { path: 'rates', data: { templateKey: 'rates' }, loadComponent: () => import('./core/routing/template-route-outlet').then(m => m.TemplateRouteOutlet) },
          { path: 'price-lists', data: { templateKey: 'priceLists' }, loadComponent: () => import('./core/routing/template-route-outlet').then(m => m.TemplateRouteOutlet) },
          { path: 'calendar', data: { templateKey: 'calendar' }, loadComponent: () => import('./core/routing/template-route-outlet').then(m => m.TemplateRouteOutlet) },
          { path: 'facilities', data: { templateKey: 'facilities' }, loadComponent: () => import('./core/routing/template-route-outlet').then(m => m.TemplateRouteOutlet) }
        ]
      },
      {
        path: 'housekeeping',
        loadComponent: () => import('./features/housekeeping/housekeeping').then(m => m.Housekeeping),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'overview' },
          { path: 'overview', data: { templateKey: 'overview' }, loadComponent: () => import('./core/routing/template-route-outlet').then(m => m.TemplateRouteOutlet) },
          { path: 'tasks', data: { templateKey: 'tasks' }, loadComponent: () => import('./core/routing/template-route-outlet').then(m => m.TemplateRouteOutlet) },
          { path: 'repairs', data: { templateKey: 'repairs' }, loadComponent: () => import('./core/routing/template-route-outlet').then(m => m.TemplateRouteOutlet) },
          { path: 'inspection', data: { templateKey: 'inspection' }, loadComponent: () => import('./core/routing/template-route-outlet').then(m => m.TemplateRouteOutlet) },
          { path: 'history', data: { templateKey: 'history' }, loadComponent: () => import('./core/routing/template-route-outlet').then(m => m.TemplateRouteOutlet) }
        ]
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
          ),
        children: reservationTabRoutes
      },
      {
        path: 'reservations/:id',
        loadComponent: () =>
          import('./features/reservation-details/reservation-details').then(
            m => m.ReservationDetails
          ),
        children: reservationTabRoutes
      }
    ]
  },
  {
    path: '**',
    redirectTo: ''
  }
];

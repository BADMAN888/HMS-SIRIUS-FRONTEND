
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
  { path: 'key-cards', data: { preserveTabState: true }, loadComponent: () => import('./features/reservation-details/tabs/key-cards-tab/key-cards-tab').then(m => m.KeyCardsTab) },
  { path: '**', redirectTo: 'reservation' }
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
            { path: 'events', data: { preserveTabState: true }, loadComponent: () => import('./features/groups/tabs/events-tab/events-tab').then(m => m.EventsTab) },
            { path: '**', redirectTo: 'group-card' }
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
          { path: 'legal-entities', data: { preserveTabState: true }, loadComponent: () => import('./features/hotel-settings/tabs/legal-entities-tab/legal-entities-tab').then(m => m.LegalEntitiesTab) },
          { path: 'users', data: { preserveTabState: true }, canActivate: [canManageHotelUsers], loadComponent: () => import('./features/hotel-settings/tabs/users-tab/users-tab').then(m => m.UsersTab) },
          { path: '**', redirectTo: 'information' }
        ]
      },
      {
        path: 'pricing',
        loadComponent: () => import('./features/pricing-settings/pricing-settings').then(m => m.PricingSettings),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'rates' },
          { path: 'rates', data: { preserveTabState: true }, loadComponent: () => import('./features/pricing-settings/tabs/rates-tab/rates-tab').then(m => m.RatesTab) },
          { path: 'price-lists', data: { preserveTabState: true }, loadComponent: () => import('./features/pricing-settings/tabs/price-lists-tab/price-lists-tab').then(m => m.PriceListsTab) },
          { path: 'facilities', data: { preserveTabState: true }, loadComponent: () => import('./features/pricing-settings/tabs/facilities-tab/facilities-tab').then(m => m.FacilitiesTab) },
          { path: 'accounting', redirectTo: '/accounting/taxes', pathMatch: 'full' },
          { path: '**', redirectTo: 'rates' }
        ]
      },
      {
        path: 'companies',
        loadComponent: () => import('./features/companies/companies-layout').then(m => m.CompaniesLayout),
        children: [
          { path: '', pathMatch: 'full', loadComponent: () => import('./features/companies/companies').then(m => m.Companies) },
          { path: ':companyName', pathMatch: 'full', loadComponent: () => import('./features/companies/company-details').then(m => m.CompanyDetails) },
          { path: ':companyName/accrual', loadComponent: () => import('./features/companies/company-accrual').then(m => m.CompanyAccrual) },
          { path: ':companyName/bookings', loadComponent: () => import('./features/companies/company-bookings').then(m => m.CompanyBookings) },
          { path: ':companyName/changes', pathMatch: 'full', redirectTo: '/companies/:companyName' },
          { path: ':companyName/transfers', loadComponent: () => import('./features/companies/company-transfers').then(m => m.CompanyTransfers) }
        ]
      },
      {
        path: 'accounting',
        loadComponent: () => import('./features/accounting/accounting-layout').then(m => m.AccountingLayout),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'overview' },
          { path: 'chart-of-accounts', loadComponent: () => import('./features/accounting/tabs/chart-of-accounts-tab/chart-of-accounts-tab').then(m => m.ChartOfAccountsTab) },
          { path: 'journal', loadComponent: () => import('./features/accounting/tabs/journal-tab/journal-tab').then(m => m.JournalTab) },
          { path: 'trial-balance', loadComponent: () => import('./features/accounting/tabs/trial-balance-tab/trial-balance-tab').then(m => m.TrialBalanceTab) },
          { path: 'legal-entities', loadComponent: () => import('./features/accounting/tabs/legal-entities-tab/legal-entities-tab').then(m => m.AccountingLegalEntitiesTab) },
          { path: 'taxes', data: { section: 'taxes' }, loadComponent: () => import('./features/accounting/tabs/taxes-tab/taxes-tab').then(m => m.TaxesTab) },
          { path: 'tourist-tax', data: { section: 'tourist' }, loadComponent: () => import('./features/accounting/tabs/tourist-tax-tab/tourist-tax-tab').then(m => m.TouristTaxTab) },
          { path: 'services', data: { section: 'services' }, loadComponent: () => import('./features/accounting/tabs/services-tab/services-tab').then(m => m.ServiceAccountingTab) },
          { path: 'calculator', data: { section: 'calculator' }, loadComponent: () => import('./features/accounting/tabs/calculator-tab/calculator-tab').then(m => m.TaxCalculatorTab) },
          { path: 'overview', data: { view: 'overview' }, loadComponent: () => import('./features/accounting/tabs/overview-tab/overview-tab').then(m => m.AccountingOverviewTab) },
          { path: 'folios', data: { view: 'folios' }, loadComponent: () => import('./features/accounting/tabs/folios-tab/folios-tab').then(m => m.AccountingFoliosTab) },
          { path: 'documents', loadComponent: () => import('./features/accounting/tabs/folio-documents-tab/folio-documents-tab').then(m => m.FolioDocumentsTab) },
          { path: 'tax-invoices', loadComponent: () => import('./features/accounting/tabs/tax-invoices-tab/tax-invoices-tab').then(m => m.TaxInvoicesTab) },
          { path: 'payments', data: { view: 'payments' }, loadComponent: () => import('./features/accounting/tabs/payments-tab/payments-tab').then(m => m.AccountingPaymentsTab) },
          { path: 'receivables', data: { view: 'receivables' }, loadComponent: () => import('./features/accounting/tabs/receivables-tab/receivables-tab').then(m => m.AccountingReceivablesTab) },
          { path: 'revenue', data: { view: 'revenue' }, loadComponent: () => import('./features/accounting/tabs/revenue-tab/revenue-tab').then(m => m.AccountingRevenueTab) },
          { path: 'reports', data: { view: 'reports' }, loadComponent: () => import('./features/accounting/tabs/reports-tab/reports-tab').then(m => m.AccountingReportsTab) },
          { path: 'bank-accounts', loadComponent: () => import('./features/accounting/tabs/bank-accounts-tab/bank-accounts-tab').then(m => m.BankAccountsTab) },
          { path: 'cash', loadComponent: () => import('./features/finance/finance').then(m => m.Finance) },
          { path: 'companies', pathMatch: 'full', redirectTo: '/companies' },
          { path: 'companies/:companyName', pathMatch: 'full', redirectTo: '/companies/:companyName' },
          { path: 'companies/:companyName/accrual', pathMatch: 'full', redirectTo: '/companies/:companyName/accrual' },
          { path: 'companies/:companyName/bookings', pathMatch: 'full', redirectTo: '/companies/:companyName/bookings' },
          { path: 'companies/:companyName/changes', pathMatch: 'full', redirectTo: '/companies/:companyName' },
          { path: 'companies/:companyName/transfers', pathMatch: 'full', redirectTo: '/companies/:companyName/transfers' }
        ]
      },
      {
        path: 'housekeeping',
        loadComponent: () => import('./features/housekeeping/housekeeping').then(m => m.Housekeeping),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'overview' },
          { path: 'overview', data: { preserveTabState: true }, loadComponent: () => import('./features/housekeeping/tabs/overview-tab/overview-tab').then(m => m.HousekeepingOverviewTab) },
          { path: 'tasks', data: { preserveTabState: true }, loadComponent: () => import('./features/housekeeping/tabs/tasks-tab/tasks-tab').then(m => m.HousekeepingTasksTab) },
          { path: 'repairs', data: { preserveTabState: true }, loadComponent: () => import('./features/housekeeping/tabs/repairs-tab/repairs-tab').then(m => m.HousekeepingRepairsTab) },
          { path: 'inspection', data: { preserveTabState: true }, loadComponent: () => import('./features/housekeeping/tabs/inspection-tab/inspection-tab').then(m => m.HousekeepingInspectionTab) },
          { path: 'history', data: { preserveTabState: true }, loadComponent: () => import('./features/housekeeping/tabs/history-tab/history-tab').then(m => m.HousekeepingHistoryTab) },
          { path: '**', redirectTo: 'overview' }
        ]
      },
      { path: 'reports', pathMatch: 'full', redirectTo: 'reports/manager' },
      {
        path: 'reports/:reportId',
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

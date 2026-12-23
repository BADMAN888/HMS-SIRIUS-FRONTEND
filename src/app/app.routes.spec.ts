import { describe, expect, it } from 'vitest';
import { routes } from './app.routes';

describe('application route structure', () => {
  const appRoutes = routes.find(route => route.path === '')?.children ?? [];
  const routeAt = (path: string) => appRoutes.find(route => route.path === path);

  it('provides a deep link for every reservation section and redirects invalid sections', () => {
    const reservationTabs = routeAt('reservations/:id')?.children ?? [];
    expect(reservationTabs.map(route => route.path)).toEqual([
      '', 'reservation', 'profiles', 'accrual', 'registration-form', 'confirmation', 'key-cards', '**'
    ]);
    expect(routeAt('reservations/new')?.children).toBeDefined();
  });

  it('keeps the feature tab sections addressable and defines safe defaults', () => {
    const groups = routeAt('groups')?.children ?? [];
    const hotels = routeAt('hotel')?.children ?? [];
    const pricing = routeAt('pricing')?.children ?? [];
    const housekeeping = routeAt('housekeeping')?.children ?? [];

    expect(groups.some(route => route.path === ':id')).toBe(true);
    expect(hotels.map(route => route.path)).toContain('users');
    expect(pricing.map(route => route.path)).toContain('price-lists');
    expect(housekeeping.map(route => route.path)).toContain('inspection');
    expect(hotels[0]).toMatchObject({ path: '', redirectTo: 'information' });
    expect(pricing[0]).toMatchObject({ path: '', redirectTo: 'rates' });
    expect(housekeeping[0]).toMatchObject({ path: '', redirectTo: 'overview' });
    expect(pricing.map(route => route.path)).toEqual(['', 'rates', 'price-lists', 'facilities', 'accounting', '**']);
    expect(housekeeping.map(route => route.path)).toEqual(['', 'overview', 'tasks', 'repairs', 'inspection', 'history', '**']);
    expect(pricing[1].loadComponent).toBeTypeOf('function');
    expect(housekeeping[1].loadComponent).toBeTypeOf('function');
  });

  it('opens accounting independently and redirects the former pricing URL', () => {
    expect(routeAt('accounting')?.loadComponent).toBeTypeOf('function');
    expect(routeAt('pricing')?.children?.find(route => route.path === 'accounting'))
      .toMatchObject({ redirectTo: '/accounting/taxes', pathMatch: 'full' });
    const children = routeAt('accounting')?.children ?? [];
    expect(children[0]).toMatchObject({ redirectTo: 'overview' });
    expect(children.find(route => route.path === 'companies/:companyName')).toMatchObject({ redirectTo: '/companies/:companyName', pathMatch: 'full' });
    expect(children.map(route => route.path)).toEqual(expect.arrayContaining([
      'legal-entities', 'bank-accounts', 'taxes', 'tourist-tax', 'services', 'folios',
      'documents', 'payments', 'cash', 'receivables', 'revenue', 'reports'
    ]));
  });

  it('opens companies as an independent feature and redirects former accounting links', () => {
    const companies = routeAt('companies');
    expect(companies?.loadComponent).toBeTypeOf('function');
    expect(companies?.children?.map(route => route.path)).toEqual([
      '', ':companyName', ':companyName/accrual', ':companyName/bookings', ':companyName/changes', ':companyName/transfers'
    ]);
    const legacy = routeAt('accounting')?.children ?? [];
    for (const suffix of ['', '/accrual', '/bookings', '/transfers']) {
      expect(legacy.find(route => route.path === 'companies/:companyName' + suffix))
        .toMatchObject({ redirectTo: '/companies/:companyName' + suffix, pathMatch: 'full' });
    }
    expect(legacy.find(route => route.path === 'companies')).toMatchObject({ redirectTo: '/companies' });
  });

  it('gives reports a stable URL and redirects the old base URL to the default report', () => {
    expect(routeAt('reports')).toMatchObject({ redirectTo: 'reports/manager' });
    expect(routeAt('reports/:reportId')?.loadComponent).toBeTypeOf('function');
  });
});

import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { CompanyResponse } from '../../core/models/company-response.model';
import { CompanyService } from '../../core/services/company.service';
import { LegalEntityService } from '../../core/services/legal-entity.service';
import { Companies } from './companies';
import { companyAtSlug, companySlug } from './company-url';

describe('Companies', () => {
  const company = { id: 10, legalEntityId: 1, shortName: 'Готель Сіріус', active: true } as CompanyResponse;
  it('creates a company from an unused legal entity', () => {
    const api = { getAll: vi.fn(() => of([company])), create: vi.fn(() => of(company)) };
    const legal = { getAll: vi.fn(() => of([
      { id: 1, active: true }, { id: 2, active: true }
    ])) };
    TestBed.configureTestingModule({
      imports: [Companies],
      providers: [provideRouter([]), { provide: CompanyService, useValue: api },
        { provide: LegalEntityService, useValue: legal }]
    });
    const fixture = TestBed.createComponent(Companies);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.startCreate();
    expect(component.available().map(e => e.id)).toEqual([2]);
    component.legalEntityId = 2;
    component.create();
    expect(api.create).toHaveBeenCalledWith({ legalEntityId: 2 });
    fixture.destroy();
  });
  it('resolves Ukrainian names and disambiguates duplicate names', () => {
    expect(companySlug(company, [company])).toBe('готель-сіріус');
    expect(companyAtSlug('готель-сіріус', [company])).toBe(company);
    const duplicate = { ...company, id: 11 };
    expect(companySlug(company, [company, duplicate])).toBe('готель-сіріус~10');
    expect(companyAtSlug('готель-сіріус~11', [company, duplicate])).toBe(duplicate);
  });
});

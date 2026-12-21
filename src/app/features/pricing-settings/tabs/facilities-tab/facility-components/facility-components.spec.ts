import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { FacilityComponents } from './facility-components';
import { ServiceComponentService } from '../../../../../core/services/service-component.service';
import { ComponentQuantityBasis as Basis } from '../../../../../core/models/enums/component-quantity-basis.enum';
import { ComponentPriceSource as Source } from '../../../../../core/models/enums/component-price-source.enum';

describe('FacilityComponents', () => {
  const row = { id: 8, rateId: null, parentFacilityId: 1, facilityId: 2, facilityName: 'Breakfast',
    priceSource: Source.FACILITY_PRICE, quantityBasis: Basis.GUEST_NIGHTS, multiplier: 1,
    included: true, sortOrder: 0, active: true };

  it('adds, edits and removes a component using the selected parent', () => {
    const api = {
      getByFacility: vi.fn(() => of([])),
      getByRate: vi.fn(() => of([])),
      create: vi.fn(() => of(row)),
      update: vi.fn(() => of({ ...row, quantityBasis: Basis.ADULT_NIGHTS })),
      deactivate: vi.fn(() => of(undefined))
    };
    TestBed.configureTestingModule({ imports: [FacilityComponents],
      providers: [{ provide: ServiceComponentService, useValue: api }] });
    const fixture = TestBed.createComponent(FacilityComponents);
    fixture.componentRef.setInput('parentId', 1);
    fixture.componentRef.setInput('facilities', []);
    fixture.componentRef.setInput('rates', [{ id: 3, name: 'BB' }]);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.rateId.set(3);
    fixture.detectChanges();
    component.form.facilityId = 2;
    component.save();
    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ parentFacilityId: null, rateId: 3, quantityBasis: Basis.GUEST_NIGHTS }));
    expect(component.rows()).toHaveLength(1);
    component.edit(row);
    component.form.quantityBasis = Basis.ADULT_NIGHTS;
    component.save();
    expect(api.update).toHaveBeenCalledWith(8, expect.objectContaining({ quantityBasis: Basis.ADULT_NIGHTS }));
    expect(component.rows()[0].quantityBasis).toBe(Basis.ADULT_NIGHTS);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    component.remove(row);
    expect(api.deactivate).toHaveBeenCalledWith(8);
    expect(component.rows()).toHaveLength(0);
    confirm.mockRestore();
    fixture.destroy();
  });

  it('does not submit without a service', () => {
    const api = { getByFacility: vi.fn(() => of([])), getByRate: vi.fn(() => of([])), create: vi.fn() };
    TestBed.configureTestingModule({ imports: [FacilityComponents],
      providers: [{ provide: ServiceComponentService, useValue: api }] });
    const fixture = TestBed.createComponent(FacilityComponents);
    fixture.componentRef.setInput('parentId', 1);
    fixture.componentRef.setInput('facilities', []);
    fixture.componentRef.setInput('rates', [{ id: 3, name: 'BB' }]);
    fixture.detectChanges();
    fixture.componentInstance.rateId.set(3);
    fixture.componentInstance.save();
    expect(api.create).not.toHaveBeenCalled();
    expect(fixture.componentInstance.error()).toBeTruthy();
    fixture.destroy();
  });

  it('loads and saves a selected service package', () => {
    const api = { getByFacility: vi.fn(() => of([row])), getByRate: vi.fn(() => of([])),
      create: vi.fn(() => of(row)) };
    TestBed.configureTestingModule({ imports: [FacilityComponents],
      providers: [{ provide: ServiceComponentService, useValue: api }] });
    const fixture = TestBed.createComponent(FacilityComponents);
    fixture.componentRef.setInput('parentId', 1);
    fixture.componentRef.setInput('facilities', []);
    fixture.componentRef.setInput('rates', []);
    fixture.componentInstance.mode.set('facility');
    fixture.detectChanges();
    expect(api.getByFacility).toHaveBeenCalledWith(1);
    expect(fixture.componentInstance.rows()).toHaveLength(1);
    fixture.componentInstance.form.facilityId = 2;
    fixture.componentInstance.save();
    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ rateId: null, parentFacilityId: 1 }));
    fixture.destroy();
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, beforeEach, expect, it } from 'vitest';
import { LegalEntityService } from '../../core/services/legal-entity.service';
import { CashRegisterService } from '../../core/services/cash-register.service';
import { HotelContextService } from '../../core/services/hotel-context.service';
import { Finance } from './finance';

describe('Finance', () => {
  let fixture: ComponentFixture<Finance>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Finance],
      providers: [
        { provide: HotelContextService, useValue: { ready: signal(false), selectedHotelId: signal(null), hotels: signal([]), loadHotels: () => ({ subscribe: () => undefined }) } },
        { provide: LegalEntityService, useValue: {} },
        { provide: CashRegisterService, useValue: {} }
      ]
    });
    fixture = TestBed.createComponent(Finance);
  });

  it('accepts only positive operation amounts and nonnegative shift balances', () => {
    const finance = fixture.componentInstance;
    expect(finance.isValidPositiveAmount(0)).toBe(false);
    expect(finance.isValidPositiveAmount(0.01)).toBe(true);
    expect(finance.isValidPositiveAmount(Number.NaN)).toBe(false);
    expect(finance.isValidNonNegativeAmount(0)).toBe(true);
    expect(finance.isValidNonNegativeAmount(-0.01)).toBe(false);
  });
});

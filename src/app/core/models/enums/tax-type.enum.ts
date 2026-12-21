export enum TaxType {
  VAT = 'VAT',
  EXCISE = 'EXCISE',
  TOURIST_TAX = 'TOURIST_TAX',
  OTHER = 'OTHER'
}

export enum TaxCalculationMethod {
  PERCENTAGE = 'PERCENTAGE',
  FIXED_PER_UNIT = 'FIXED_PER_UNIT'
}

export enum TaxBaseType {
  NET_PRICE = 'NET_PRICE',
  PRICE_WITH_VAT = 'PRICE_WITH_VAT'
}

import { CompanyResponse } from '../../core/models/company-response.model';

function nameSlug(name: string): string {
  return name.normalize('NFKC').toLocaleLowerCase('uk-UA')
    .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'company';
}

export function companySlug(company: CompanyResponse, companies: CompanyResponse[]): string {
  const slug = nameSlug(company.shortName);
  const duplicates = companies.filter(c => nameSlug(c.shortName) === slug);
  return duplicates.length > 1 ? `${slug}~${company.id}` : slug;
}

export function companyAtSlug(slug: string, companies: CompanyResponse[]): CompanyResponse | undefined {
  return companies.find(c => companySlug(c, companies) === slug);
}

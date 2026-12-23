import { OrganizationalLegalForm } from './enums/organizational-legal-form.enum';
import { Nationality } from './enums/nationality.enum';

export interface LegalEntityResponse {
  id: number;
  fullName: string;
  shortName: string;
  edrpou: string;
  registrationDate: string | null;
  organizationalLegalForm: OrganizationalLegalForm;
  active: boolean;
  vatPayer: boolean;
  excisePayer: boolean;
  address?: string | null;
  country?: Nationality | null;
  createdAt: string;
  updatedAt: string;
}

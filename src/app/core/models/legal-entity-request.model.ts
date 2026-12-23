import { OrganizationalLegalForm } from './enums/organizational-legal-form.enum';
import { Nationality } from './enums/nationality.enum';

export interface LegalEntityRequest {
  fullName: string;
  shortName: string;
  edrpou: string;
  registrationDate?: string | null;
  organizationalLegalForm: OrganizationalLegalForm;
  vatPayer?: boolean;
  excisePayer?: boolean;
  address?: string | null;
  country?: Nationality | null;
}

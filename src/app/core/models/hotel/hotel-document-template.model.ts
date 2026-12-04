export interface HotelDocumentTemplateRequest {
  title: string;
  subject: string | null;
  headerText: string | null;
  bodyText: string | null;
  footerText: string | null;
}

export interface HotelDocumentTemplateResponse {
  id: number | null;
  hotelId: number;
  templateKey: string;
  title: string;
  subject: string | null;
  headerText: string | null;
  bodyText: string | null;
  footerText: string | null;
  customized: boolean;
  updatedAt: string | null;
}

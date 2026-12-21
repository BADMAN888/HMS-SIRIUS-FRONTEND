import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
export interface TouristTaxRuleRequest {
  taxRateId:number; taxStatus:'RESIDENT'|'NON_RESIDENT'; quantityBasis:'ADULTS'|'GUESTS';
  validFrom:string; validTo:string|null; baseAmount:number|null; active:boolean;
}
export interface TouristTaxRule extends TouristTaxRuleRequest { id:number; hotelId:number }
@Injectable({providedIn:'root'})
export class TouristTaxRuleService {
  private readonly http=inject(HttpClient);
  private url(h:number){return `${environment.apiUrl}/api/accounting/hotels/${h}/tourist-tax-rules`;}
  list(h:number){return this.http.get<TouristTaxRule[]>(this.url(h));}
  save(h:number,id:number|null,r:TouristTaxRuleRequest){
    return id ? this.http.put<TouristTaxRule>(`${this.url(h)}/${id}`,r) : this.http.post<TouristTaxRule>(this.url(h),r);
  }
}

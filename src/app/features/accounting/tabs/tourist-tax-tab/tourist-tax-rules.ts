import { Component, effect, inject, Input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HotelContextService } from '../../../../core/services/hotel-context.service';
import { TouristTaxRule, TouristTaxRuleRequest, TouristTaxRuleService } from '../../../../core/services/tourist-tax-rule.service';
import { apiErrorMessage } from '../../../../core/utils/api-error-message';
import { TaxRateResponse } from '../../../../core/models/billing/tax-rate.model';
import { TaxCalculationMethod, TaxType } from '../../../../core/models/enums/tax-type.enum';
@Component({selector:'app-tourist-tax-rules',standalone:true,imports:[FormsModule],
  templateUrl:'./tourist-tax-rules.html',styleUrl:'../../shared/ledger-tabs.scss'})
export class TouristTaxRules {
  private readonly context=inject(HotelContextService);
  private readonly api=inject(TouristTaxRuleService);
  readonly rules=signal<TouristTaxRule[]>([]);
  readonly busy=signal(false);
  readonly error=signal('');
  readonly notice=signal('');
  private readonly reload=signal(0);
  editing:number|null=null;
  form:TouristTaxRuleRequest=this.empty();
  constructor(){
    effect(onCleanup=>{
      const h=this.context.selectedHotelId();this.reload();this.rules.set([]);
      if(!h)return;
      this.busy.set(true);
      const sub=this.api.list(h).subscribe({next:r=>{this.rules.set(r);this.busy.set(false);},
        error:x=>{this.busy.set(false);this.error.set(apiErrorMessage(x,'Не вдалося завантажити правила.'));}});
      onCleanup(()=>sub.unsubscribe());
    });
  }
  private empty():TouristTaxRuleRequest{return {taxRateId:0,taxStatus:'RESIDENT',quantityBasis:'ADULTS',validFrom:'',validTo:null,baseAmount:null,active:true};}
  create():void{this.editing=null;this.form=this.empty();this.error.set('');this.notice.set('');}
  edit(r:TouristTaxRule):void{this.editing=r.id;this.form={taxRateId:r.taxRateId,taxStatus:r.taxStatus,
    quantityBasis:r.quantityBasis,validFrom:r.validFrom,validTo:r.validTo,baseAmount:r.baseAmount,active:r.active};this.error.set('');this.notice.set('');}
  save():void{
    const h=this.context.selectedHotelId();if(!h||!this.form.taxRateId||this.busy())return;
    this.busy.set(true);this.error.set('');this.notice.set('');
    this.api.save(h,this.editing,{...this.form,validTo:this.form.validTo||null}).subscribe({
      next:()=>{this.busy.set(false);this.create();this.notice.set('Правило збережено.');this.reload.update(n=>n+1);},
      error:x=>{this.busy.set(false);this.error.set(apiErrorMessage(x,'Не вдалося зберегти правило.'));}
    });
  }
  // The parent supplies the current rates, including newly saved rates.
  @Input() rates:TaxRateResponse[]=[];
  get availableRates():TaxRateResponse[]{return this.rates.filter(r=>r.active && r.taxType===TaxType.TOURIST_TAX);}
  get percentage():boolean{return this.rates.find(r=>r.id===this.form.taxRateId)?.calculationMethod===TaxCalculationMethod.PERCENTAGE;}
  rateName(id:number):string{return this.rates.find(r=>r.id===id)?.name??String(id);}
}

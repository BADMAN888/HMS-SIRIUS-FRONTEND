import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { HotelContextService } from '../../../../core/services/hotel-context.service';
import { TaxCandidate, TaxDraft, TaxInvoiceDraftService } from '../../../../core/services/tax-invoice-draft.service';
import { ReportDocumentFormat } from '../../../../core/services/report-document.service';
import { apiErrorMessage } from '../../../../core/utils/api-error-message';
@Component({selector:'app-tax-invoices-tab',standalone:true,imports:[FormsModule],
  templateUrl:'./tax-invoices-tab.html',styleUrl:'../../shared/ledger-tabs.scss'})
export class TaxInvoicesTab {
  private readonly context=inject(HotelContextService);
  private readonly api=inject(TaxInvoiceDraftService);
  readonly candidates=signal<TaxCandidate[]>([]);
  readonly drafts=signal<TaxDraft[]>([]);
  readonly busy=signal(false);
  readonly error=signal('');
  readonly notice=signal('');
  private readonly reload=signal(0);
  documentId:number|null=null;
  number=''; eventDate=''; sellerVatId=''; buyerVatId='';
  codes:Record<number,string>={};
  format:ReportDocumentFormat='PDF';
  constructor(){
    effect(onCleanup=>{
      const h=this.context.selectedHotelId();this.reload();
      this.candidates.set([]);this.drafts.set([]);this.documentId=null;this.codes={};this.error.set('');
      if(!h){this.busy.set(false);return;}
      this.busy.set(true);
      const sub=forkJoin({candidates:this.api.candidates(h),drafts:this.api.list(h)}).subscribe({
        next:r=>{this.candidates.set(r.candidates);this.drafts.set(r.drafts);this.busy.set(false);},
        error:x=>this.fail(x)
      });onCleanup(()=>sub.unsubscribe());
    });
  }
  chosen():TaxCandidate|undefined{return this.candidates().find(c=>c.documentId===this.documentId);}
  select(id:number|null):void{this.documentId=id;this.codes={};this.error.set('');}
  save():void{
    const c=this.chosen();if(!c||this.busy())return;
    if(c.lines.some(l=>!this.codes[l.lineIndex]?.trim())){this.error.set('Вкажіть код кожного рядка.');return;}
    this.busy.set(true);this.error.set('');this.notice.set('');
    this.api.create({documentId:c.documentId,number:this.number,eventDate:this.eventDate,sellerVatId:this.sellerVatId,
      buyerVatId:this.buyerVatId||null,codes:c.lines.map(l=>({lineIndex:l.lineIndex,code:this.codes[l.lineIndex]}))}).subscribe({
      next:()=>{this.busy.set(false);this.number='';this.eventDate='';this.notice.set('Проєкт збережено.');this.reload.update(n=>n+1);},
      error:x=>this.fail(x)
    });
  }
  download(id:number):void{
    const format=this.format;
    this.api.file(id,format).subscribe({next:blob=>{
      const url=URL.createObjectURL(blob), a=document.createElement('a');a.href=url;
      a.download=`tax-invoice-draft-${id}.${format.toLowerCase()}`;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    },error:x=>this.fail(x)});
  }
  private fail(x:unknown):void{this.busy.set(false);this.error.set(apiErrorMessage(x,'Не вдалося виконати операцію.'));}
}

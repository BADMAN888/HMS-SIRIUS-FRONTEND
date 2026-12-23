import { Component, effect, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { JournalEntry, JournalRequest, LedgerAccount } from '../../../../core/services/ledger.service';
import { LedgerContext } from '../../shared/ledger-context.base';
@Component({selector:'app-journal-tab', standalone:true, imports:[FormsModule],
  templateUrl:'./journal-tab.html', styleUrl:'../../shared/ledger-tabs.scss'})
export class JournalTab extends LedgerContext {
  readonly entries=signal<JournalEntry[]>([]);
  readonly accounts=signal<LedgerAccount[]>([]);
  form: Omit<JournalRequest,'legalEntityId'> = {entryDate:this.today(), description:'', lines:[this.line(),this.line()]};
  reverseId: number | null = null;
  reason='';
  constructor() {
    super();
    effect(onCleanup => {
      const h=this.hotelId(), e=this.entityId(); this.reload();
      this.entries.set([]); this.accounts.set([]); this.error.set('');
      if (!h || !e) { this.busy.set(false); return; }
      this.busy.set(true);
      const sub=forkJoin({entries:this.api.journal(h),accounts:this.api.accounts(h,e)}).subscribe({
        next:r=>{this.entries.set(r.entries.filter(j=>j.legalEntityId===e));this.accounts.set(r.accounts);this.busy.set(false);},
        error:x=>this.fail(x)
      });
      onCleanup(()=>sub.unsubscribe());
    });
  }
  private today(): string {
    const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  private line() { return {accountId:0,debit:0,credit:0}; }
  addLine(): void { this.form.lines.push(this.line()); }
  removeLine(i:number): void { if(this.form.lines.length>2) this.form.lines.splice(i,1); }
  canReverse(e:JournalEntry): boolean { return !e.documentId && !e.paymentId && !e.reversalOfId && !this.entries().some(x=>x.reversalOfId===e.id); }
  save(): void {
    const h=this.hotelId(), e=this.entityId(); if(!h || !e || this.busy())return;
    this.busy.set(true);this.error.set('');this.notice.set('');
    this.api.post(h,{...this.form,legalEntityId:e}).subscribe({
      next:()=>{this.busy.set(false);this.form={entryDate:this.today(),description:'',lines:[this.line(),this.line()]};
        this.notice.set('Проводку проведено.');this.refresh();},error:x=>this.fail(x)
    });
  }
  reverse(): void {
    if(!this.reverseId || !this.reason.trim() || this.busy())return;
    this.busy.set(true);this.error.set('');this.notice.set('');
    this.api.reverse(this.reverseId,this.reason).subscribe({
      next:()=>{this.busy.set(false);this.reverseId=null;this.reason='';this.notice.set('Сторно створено.');this.refresh();},
      error:x=>this.fail(x)
    });
  }
}

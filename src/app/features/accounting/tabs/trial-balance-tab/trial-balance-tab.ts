import { Component, effect, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LedgerBalance } from '../../../../core/services/ledger.service';
import { LedgerContext } from '../../shared/ledger-context.base';
@Component({selector:'app-trial-balance-tab', standalone:true, imports:[FormsModule],
  templateUrl:'./trial-balance-tab.html', styleUrl:'../../shared/ledger-tabs.scss'})
export class TrialBalanceTab extends LedgerContext {
  readonly rows=signal<LedgerBalance[]>([]);
  from=''; to='';
  private readonly period=signal({from:'',to:''});
  constructor() {
    super();
    effect(onCleanup=>{
      const h=this.hotelId(), e=this.entityId(), p=this.period(); this.reload();
      this.rows.set([]); this.error.set('');
      if(!h || !e){this.busy.set(false);return;}
      this.busy.set(true);
      const sub=this.api.balance(h,e,p.from,p.to).subscribe({
        next:r=>{this.rows.set(r);this.busy.set(false);},error:x=>this.fail(x)
      });
      onCleanup(()=>sub.unsubscribe());
    });
  }
  apply(): void { this.period.set({from:this.from,to:this.to}); }
}

import { Component, effect, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { LedgerAccount, LedgerSettings } from '../../../../core/services/ledger.service';
import { LedgerContext } from '../../shared/ledger-context.base';
@Component({selector:'app-chart-of-accounts-tab', standalone:true, imports:[FormsModule],
  templateUrl:'./chart-of-accounts-tab.html', styleUrl:'../../shared/ledger-tabs.scss'})
export class ChartOfAccountsTab extends LedgerContext {
  readonly paymentFields: {key:'cashAccountId'|'cardAccountId'|'bankAccountId'|'balanceAccountId'|'advanceAccountId';label:string}[] = [
    {key:'cashAccountId',label:'Готівка'}, {key:'cardAccountId',label:'Картка'},
    {key:'bankAccountId',label:'Банк'}, {key:'balanceAccountId',label:'Баланс гостя'}, {key:'advanceAccountId',label:'Аванси'}
  ];
  readonly accounts = signal<LedgerAccount[]>([]);
  editingId: number | null = null;
  form = {code:'', name:'', active:true};
  settings = this.emptySettings();
  constructor() {
    super();
    effect(onCleanup => {
      const h=this.hotelId(), e=this.entityId(); this.reload();
      this.accounts.set([]); this.newAccount(); this.settings=this.emptySettings(); this.error.set('');
      if (!h || !e) { this.busy.set(false); return; }
      this.busy.set(true);
      const sub=forkJoin({accounts:this.api.accounts(h,e), settings:this.api.settings(h,e)}).subscribe({
        next: r => {
          this.accounts.set(r.accounts);
          if (r.settings) this.settings={...r.settings};
          this.busy.set(false);
        }, error: x => this.fail(x)
      });
      onCleanup(() => sub.unsubscribe());
    });
  }
  private emptySettings(): Omit<LedgerSettings,'legalEntityId'> {
    return {receivableAccountId:0, revenueAccountId:0, taxAccountId:null, automaticPosting:false, closedThrough:null,
      automaticPayments:false,cashAccountId:null,cardAccountId:null,bankAccountId:null,balanceAccountId:null,advanceAccountId:null};
  }
  newAccount(): void { this.editingId=null; this.form={code:'',name:'',active:true}; }
  edit(a: LedgerAccount): void { this.editingId=a.id; this.form={code:a.code,name:a.name,active:a.active}; }
  saveAccount(): void {
    const h=this.hotelId(), e=this.entityId(); if (!h || !e || this.busy()) return;
    this.busy.set(true); this.error.set(''); this.notice.set('');
    this.api.saveAccount(h,e,this.editingId,this.form).subscribe({
      next: () => { this.busy.set(false); this.notice.set('Рахунок збережено.'); this.refresh(); },
      error: x => this.fail(x)
    });
  }
  saveSettings(): void {
    const h=this.hotelId(), e=this.entityId();
    if (!h || !e || !this.settings.receivableAccountId || !this.settings.revenueAccountId || this.busy()) return;
    this.busy.set(true); this.error.set(''); this.notice.set('');
    const s=this.settings;
    this.api.saveSettings(h,e,{receivableAccountId:s.receivableAccountId,revenueAccountId:s.revenueAccountId,
      taxAccountId:s.taxAccountId || null,automaticPosting:s.automaticPosting,closedThrough:s.closedThrough || null,
      automaticPayments:s.automaticPayments,cashAccountId:s.cashAccountId,cardAccountId:s.cardAccountId,
      bankAccountId:s.bankAccountId,balanceAccountId:s.balanceAccountId,advanceAccountId:s.advanceAccountId}).subscribe({
      next: () => { this.busy.set(false); this.notice.set('Налаштування проведень збережено.'); this.refresh(); },
      error: x => this.fail(x)
    });
  }
}

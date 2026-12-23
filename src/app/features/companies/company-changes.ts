import { DatePipe } from '@angular/common';
import { AfterViewInit, Component, ElementRef, inject, Input, OnInit, output, signal, ViewChild } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { CompanyChange, CompanyFinanceService } from '../../core/services/company-finance.service';

@Component({
  selector: 'app-company-changes', standalone: true, imports: [DatePipe, MatIconModule],
  templateUrl: './company-changes.html', styleUrl: './company-changes.scss'
})
export class CompanyChanges implements OnInit, AfterViewInit {
  @Input({ required: true }) companyId!: number;
  @Input({ required: true }) hotelId!: number;
  @ViewChild('dialog', { static: true }) dialog!: ElementRef<HTMLDialogElement>;
  readonly closed = output<void>();
  private readonly finance = inject(CompanyFinanceService);
  readonly changes = signal<CompanyChange[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  ngOnInit(): void {
    this.finance.history(this.companyId, this.hotelId).subscribe({
      next: rows => { this.changes.set(rows); this.loading.set(false); },
      error: () => { this.error.set(true); this.loading.set(false); }
    });
  }
  ngAfterViewInit(): void { this.dialog.nativeElement.showModal(); }
  close(): void { this.dialog.nativeElement.close(); }
  backdrop(event: MouseEvent): void {
    if (event.target === this.dialog.nativeElement) this.close();
  }
  fieldLabel(field: string): string {
    const labels: Record<string, string> = {
      fullName: 'Повна назва', shortName: 'Коротка назва', edrpou: 'ЄДРПОУ', address: 'Адреса',
      country: 'Країна', registrationDate: 'Дата реєстрації', organizationalLegalForm: 'Правова форма',
      vatPayer: 'Платник ПДВ', excisePayer: 'Платник акцизу', note: 'Примітка', active: 'Статус',
      creditLimit: 'Кредитний ліміт', autoTransfer: 'Автоматичне перенесення', provider: 'Постачальник'
    };
    const [key, hotel] = field.split(':');
    return (labels[key] ?? key) + (hotel ? ' · готель №' + hotel : '');
  }
  valueLabel(field: string, value: string | null): string {
    if (value === null) return '—';
    if (['vatPayer', 'excisePayer', 'autoTransfer', 'active'].includes(field.split(':')[0])) {
      return value === 'true' ? 'Так' : 'Ні';
    }
    return value;
  }
}

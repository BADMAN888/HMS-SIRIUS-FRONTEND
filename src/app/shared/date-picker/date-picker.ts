import { DatePipe } from '@angular/common';
import {
  Component,
  ElementRef,
  HostListener,
  computed,
  forwardRef,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

type RangeSide = 'start' | 'end';

@Component({
  selector: 'app-date-picker',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './date-picker.html',
  styleUrl: './date-picker.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DatePicker),
      multi: true
    }
  ]
})
export class DatePicker implements ControlValueAccessor {
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly label = input('');
  readonly mode = input<'single' | 'range'>('single');
  readonly placeholder = input('Оберіть дату');
  readonly disabled = input(false);
  readonly clearable = input(true);
  readonly align = input<'auto' | 'start' | 'end'>('auto');

  readonly value = input<string | null | undefined>(undefined);
  readonly valueChange = output<string>();

  readonly startDate = input('');
  readonly endDate = input('');
  readonly startDateChange = output<string>();
  readonly endDateChange = output<string>();

  readonly isOpen = signal(false);
  readonly alignRight = signal(false);
  readonly calendarMonth = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  private readonly internalValue = signal('');
  private readonly cvaDisabled = signal(false);
  private rangeSelection: RangeSide = 'start';

  readonly years = Array.from({ length: 131 }, (_, i) => 1920 + i);
  readonly todayIso = this.formatIsoDate(new Date());

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.isOpen()) return;
    const target = event.target as Node | null;
    if (target && !this.host.nativeElement.contains(target)) {
      this.isOpen.set(false);
    }
  }

  writeValue(value: string | null | undefined): void {
    this.internalValue.set(this.normalizeDate(value));
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
  }

  isDisabled(): boolean {
    return this.disabled() || this.cvaDisabled();
  }

  currentSingleValue(): string {
    const ext = this.value();
    return ext !== undefined ? this.normalizeDate(ext) : this.internalValue();
  }

  readonly calendarDays = computed(() => {
    const month = this.calendarMonth();
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(first);
    start.setDate(1 - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return {
        date,
        iso: this.formatIsoDate(date),
        currentMonth: date.getMonth() === month.getMonth()
      };
    });
  });

  displayLabel(): string {
    if (this.mode() === 'range') {
      const start = this.normalizeDate(this.startDate());
      const end = this.normalizeDate(this.endDate());
      if (!start && !end) return this.placeholder();
      if (start && !end) return `${this.formatDisplayDate(start)} — оберіть кінець`;
      return `${this.formatDisplayDate(start)} — ${this.formatDisplayDate(end)}`;
    }
    const current = this.currentSingleValue();
    return current ? this.formatDisplayDate(current) : this.placeholder();
  }

  hasValue(): boolean {
    if (this.mode() === 'range') {
      return Boolean(this.normalizeDate(this.startDate()) || this.normalizeDate(this.endDate()));
    }
    return Boolean(this.currentSingleValue());
  }

  toggle(): void {
    if (this.isDisabled()) return;
    const open = !this.isOpen();
    if (open) {
      this.updateAlignment();
      const seed = this.mode() === 'range'
        ? this.normalizeDate(this.startDate()) || this.normalizeDate(this.endDate())
        : this.currentSingleValue();
      if (seed) {
        const [year, month] = seed.split('-').map(Number);
        if (year && month) {
          this.calendarMonth.set(new Date(year, month - 1, 1));
        }
      }
      this.rangeSelection = this.startDate() && !this.endDate() ? 'end' : 'start';
      this.onTouched();
    }
    this.isOpen.set(open);
  }

  shiftMonth(offset: number): void {
    const month = this.calendarMonth();
    this.calendarMonth.set(new Date(month.getFullYear(), month.getMonth() + offset, 1));
  }

  setYear(yearValue: string): void {
    const year = Number(yearValue);
    if (!Number.isInteger(year)) return;
    const month = this.calendarMonth();
    this.calendarMonth.set(new Date(year, month.getMonth(), 1));
  }

  selectToday(): void {
    const now = new Date();
    const todayIso = this.formatIsoDate(now);
    this.calendarMonth.set(new Date(now.getFullYear(), now.getMonth(), 1));
    this.selectDate(todayIso);
  }

  selectDate(iso: string): void {
    if (this.mode() === 'single') {
      this.internalValue.set(iso);
      this.onChange(iso);
      this.valueChange.emit(iso);
      this.isOpen.set(false);
      return;
    }

    if (this.rangeSelection === 'start') {
      this.startDateChange.emit(iso);
      if (this.endDate() && this.normalizeDate(this.endDate()) < iso) {
        this.endDateChange.emit('');
      }
      this.rangeSelection = 'end';
      return;
    }

    const start = this.normalizeDate(this.startDate());
    if (start && iso < start) {
      this.startDateChange.emit(iso);
      this.endDateChange.emit('');
      this.rangeSelection = 'end';
      return;
    }

    this.endDateChange.emit(iso);
    this.rangeSelection = 'start';
  }

  clear(event: MouseEvent): void {
    event.stopPropagation();
    if (this.isDisabled()) return;
    if (this.mode() === 'single') {
      this.internalValue.set('');
      this.onChange('');
      this.valueChange.emit('');
    } else {
      this.startDateChange.emit('');
      this.endDateChange.emit('');
      this.rangeSelection = 'start';
    }
  }

  isDateSelected(iso: string): boolean {
    if (this.mode() === 'single') {
      return iso === this.currentSingleValue();
    }
    return iso === this.normalizeDate(this.startDate()) || iso === this.normalizeDate(this.endDate());
  }

  isDateInRange(iso: string): boolean {
    if (this.mode() !== 'range') return false;
    const start = this.normalizeDate(this.startDate());
    const end = this.normalizeDate(this.endDate());
    return Boolean(start && end && iso > start && iso < end);
  }

  private updateAlignment(): void {
    const mode = this.align();
    if (mode === 'end') {
      this.alignRight.set(true);
      return;
    }
    if (mode === 'start' || typeof window === 'undefined') {
      this.alignRight.set(false);
      return;
    }
    const rect = this.host.nativeElement.getBoundingClientRect();
    this.alignRight.set(rect.left + 312 > window.innerWidth && rect.right >= 312);
  }

  private normalizeDate(value: string | null | undefined): string {
    return value ? value.slice(0, 10) : '';
  }

  private formatIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private formatDisplayDate(iso: string): string {
    const [year, month, day] = iso.split('-');
    if (!year || !month || !day) return iso;
    return `${day}.${month}.${year}`;
  }
}

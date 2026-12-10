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
import { TimePicker } from '../time-picker/time-picker';

@Component({
  selector: 'app-datetime-picker',
  standalone: true,
  imports: [DatePipe, TimePicker],
  templateUrl: './datetime-picker.html',
  styleUrl: './datetime-picker.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DatetimePicker),
      multi: true
    }
  ]
})
export class DatetimePicker implements ControlValueAccessor {
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly label = input('');
  readonly placeholder = input('Оберіть дату та час');
  readonly disabled = input(false);
  readonly defaultTime = input('00:00');
  readonly value = input<string | null | undefined>(undefined);
  readonly valueChange = output<string>();

  readonly isOpen = signal(false);
  readonly calendarMonth = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly todayIso = this.formatIsoDate(new Date());
  private readonly internalValue = signal('');
  private readonly cvaDisabled = signal(false);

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
    this.internalValue.set(this.normalize(value));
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

  currentValue(): string {
    const ext = this.value();
    return ext !== undefined ? this.normalize(ext) : this.internalValue();
  }

  currentDate(): string {
    return this.currentValue().slice(0, 10);
  }

  currentTime(): string {
    return this.currentValue().slice(11, 16) || this.defaultTime();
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
    const date = this.currentDate();
    if (!date) return this.placeholder();
    const [year, month, day] = date.split('-');
    return `${day}.${month}.${year} ${this.currentTime()}`;
  }

  toggle(): void {
    if (this.isDisabled()) return;
    const open = !this.isOpen();
    if (open) {
      const date = this.currentDate();
      if (date) {
        const [year, month] = date.split('-').map(Number);
        if (year && month) this.calendarMonth.set(new Date(year, month - 1, 1));
      }
      this.onTouched();
    }
    this.isOpen.set(open);
  }

  shiftMonth(offset: number): void {
    const month = this.calendarMonth();
    this.calendarMonth.set(new Date(month.getFullYear(), month.getMonth() + offset, 1));
  }

  selectToday(): void {
    const now = new Date();
    const todayIso = this.formatIsoDate(now);
    this.calendarMonth.set(new Date(now.getFullYear(), now.getMonth(), 1));
    this.selectDate(todayIso);
  }

  selectDate(iso: string): void {
    const next = `${iso}T${this.currentTime()}`;
    this.emitValue(next);
  }

  onTimeChange(time: string): void {
    const date = this.currentDate() || this.formatIsoDate(new Date());
    this.emitValue(`${date}T${time}`);
  }

  private emitValue(next: string): void {
    this.internalValue.set(next);
    this.onChange(next);
    this.valueChange.emit(next);
  }

  private normalize(value: string | null | undefined): string {
    return value ? value.slice(0, 16) : '';
  }

  private formatIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}

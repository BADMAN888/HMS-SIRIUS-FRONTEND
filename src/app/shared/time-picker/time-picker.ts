import {
  Component,
  ElementRef,
  HostListener,
  forwardRef,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

@Component({
  selector: 'app-time-picker',
  standalone: true,
  templateUrl: './time-picker.html',
  styleUrl: './time-picker.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TimePicker),
      multi: true
    }
  ]
})
export class TimePicker implements ControlValueAccessor {
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly label = input('');
  readonly placeholder = input('00:00');
  readonly disabled = input(false);
  readonly compact = input(false);
  readonly value = input<string | null | undefined>(undefined);
  readonly valueChange = output<string>();

  readonly isOpen = signal(false);
  private readonly internalValue = signal('');
  private readonly cvaDisabled = signal(false);

  readonly hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));
  readonly minutes = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0'));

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

  displayValue(): string {
    return this.currentValue() || this.placeholder();
  }

  selectedHour(): string {
    const current = this.currentValue();
    return current ? current.slice(0, 2) : '00';
  }

  selectedMinute(): string {
    const current = this.currentValue();
    return current ? current.slice(3, 5) : '00';
  }

  toggle(): void {
    if (this.isDisabled()) return;
    this.isOpen.update(open => !open);
    this.onTouched();
  }

  selectPart(part: 'hour' | 'minute', partValue: string): void {
    const hour = part === 'hour' ? partValue : this.selectedHour();
    const minute = part === 'minute' ? partValue : this.selectedMinute();
    const next = `${hour}:${minute}`;
    this.internalValue.set(next);
    this.onChange(next);
    this.valueChange.emit(next);
    if (part === 'minute') {
      this.isOpen.set(false);
    }
  }

  private normalize(value: string | null | undefined): string {
    if (!value) return '';
    return value.slice(0, 5);
  }
}

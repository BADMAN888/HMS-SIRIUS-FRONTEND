import { DatePipe } from '@angular/common';
import { Component, computed, input, OnInit, output, signal } from '@angular/core';

type StayDateField = 'checkIn' | 'checkOut';

@Component({
  selector: 'app-stay-period-picker',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './stay-period-picker.html',
  styleUrl: './stay-period-picker.scss'
})
export class StayPeriodPicker implements OnInit {
  readonly label = input('Заїзд / виїзд (з часом) *');
  readonly initiallyOpen = input(false);
  readonly checkIn = input('');
  readonly checkOut = input('');
  readonly datesDisabled = input(false);
  readonly checkInTimeDisabled = input(false);
  readonly checkInChange = output<string>();
  readonly checkOutChange = output<string>();

  readonly isOpen = signal(false);
  readonly calendarMonth = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly activeTimePicker = signal<StayDateField | null>(null);
  readonly hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));
  readonly minutes = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0'));

  private dateSelection: StayDateField = 'checkIn';

  ngOnInit(): void {
    this.isOpen.set(this.initiallyOpen());
  }

  readonly checkInTime = computed(() => this.checkIn().slice(11, 16) || '14:00');
  readonly checkOutTime = computed(() => this.checkOut().slice(11, 16) || '12:00');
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
  readonly periodLabel = computed(() => {
    const start = this.checkIn();
    const end = this.checkOut();
    if (!start && !end) return 'Оберіть дати проживання';
    if (start && !end) return `${this.formatStayDate(start)} ${this.checkInTime()} — оберіть виїзд`;
    return `${this.formatStayDate(start)} ${this.checkInTime()} — ${this.formatStayDate(end)} ${this.checkOutTime()}`;
  });

  toggle(): void {
    const open = !this.isOpen();
    if (open) {
      const current = this.checkIn();
      if (current) {
        const [year, month] = current.slice(0, 10).split('-').map(Number);
        this.calendarMonth.set(new Date(year, month - 1, 1));
      }
      this.dateSelection = this.checkIn() && !this.checkOut() ? 'checkOut' : 'checkIn';
    }
    this.isOpen.set(open);
  }

  shiftMonth(offset: number): void {
    const month = this.calendarMonth();
    this.calendarMonth.set(new Date(month.getFullYear(), month.getMonth() + offset, 1));
  }

  selectDate(iso: string): void {
    if (this.dateSelection === 'checkIn') {
      this.checkInChange.emit(`${iso}T${this.checkInTime()}`);
      if (this.checkOut() && this.checkOut().slice(0, 10) <= iso) this.checkOutChange.emit('');
      this.dateSelection = 'checkOut';
      return;
    }

    const start = this.checkIn();
    if (start && iso < start.slice(0, 10)) {
      this.checkInChange.emit(`${iso}T${this.checkInTime()}`);
      this.checkOutChange.emit('');
      this.dateSelection = 'checkOut';
      return;
    }

    this.checkOutChange.emit(`${iso}T${this.checkOutTime()}`);
    this.dateSelection = 'checkIn';
  }

  isDateSelected(iso: string): boolean {
    return iso === this.checkIn().slice(0, 10) || iso === this.checkOut().slice(0, 10);
  }

  isDateInRange(iso: string): boolean {
    const start = this.checkIn().slice(0, 10);
    const end = this.checkOut().slice(0, 10);
    return Boolean(start && end && iso > start && iso < end);
  }

  toggleTimePicker(which: StayDateField): void {
    this.activeTimePicker.set(this.activeTimePicker() === which ? null : which);
  }

  selectTimePart(which: StayDateField, part: 'hour' | 'minute', value: string): void {
    const current = which === 'checkIn' ? this.checkInTime() : this.checkOutTime();
    const [hour, minute] = current.split(':');
    this.setTime(which, part === 'hour' ? `${value}:${minute}` : `${hour}:${value}`);
    if (part === 'minute') this.activeTimePicker.set(null);
  }

  private setTime(which: StayDateField, value: string): void {
    const current = which === 'checkIn' ? this.checkIn() : this.checkOut();
    const date = current.slice(0, 10);
    const next = date ? `${date}T${value}` : '';
    if (which === 'checkIn') this.checkInChange.emit(next);
    else this.checkOutChange.emit(next);
  }

  private formatIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private formatStayDate(value: string): string {
    if (!value) return '';
    const [year, month, day] = value.slice(0, 10).split('-');
    return `${day}.${month}.${year}`;
  }
}

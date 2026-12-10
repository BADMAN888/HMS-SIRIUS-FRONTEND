import { DatePipe } from '@angular/common';
import { Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';

@Component({
  selector: 'app-grid-date-picker',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './grid-date-picker.html',
  styleUrl: './grid-date-picker.scss'
})
export class GridDatePicker {
  @Input({ required: true }) date = '';
  @Output() dateChange = new EventEmitter<string>();

  open = false;
  readonly month = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly todayIso = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  })();
  readonly days = computed(() => {
    const month = this.month();
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(first);
    start.setDate(1 - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
      return { date: day, iso, currentMonth: day.getMonth() === month.getMonth() };
    });
  });

  toggle(): void {
    this.open = !this.open;
    const selected = new Date(`${this.date}T00:00:00`);
    if (!Number.isNaN(selected.getTime())) this.month.set(new Date(selected.getFullYear(), selected.getMonth(), 1));
  }

  shiftMonth(offset: number): void {
    this.month.update(month => new Date(month.getFullYear(), month.getMonth() + offset, 1));
  }

  selectDate(iso: string): void {
    this.dateChange.emit(iso);
    this.open = false;
  }

  selectToday(): void {
    const now = new Date();
    this.month.set(new Date(now.getFullYear(), now.getMonth(), 1));
    this.selectDate(this.todayIso);
  }
}

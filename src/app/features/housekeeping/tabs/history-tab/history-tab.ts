import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Housekeeping } from '../../housekeeping';

@Component({
  selector: 'app-history-tab',
  standalone: true,
  imports: [DatePipe, FormsModule],
  templateUrl: './history-tab.html',
  styleUrl: '../../housekeeping.scss'
})
export class HousekeepingHistoryTab {
  readonly tab = inject(Housekeeping);
}

import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StayPeriodPicker } from '../../../../shared/stay-period-picker/stay-period-picker';
import { Housekeeping } from '../../housekeeping';

@Component({
  selector: 'app-repairs-tab',
  standalone: true,
  imports: [DatePipe, FormsModule, StayPeriodPicker],
  templateUrl: './repairs-tab.html',
  styleUrl: '../../housekeeping.scss'
})
export class HousekeepingRepairsTab {
  readonly tab = inject(Housekeeping);
}

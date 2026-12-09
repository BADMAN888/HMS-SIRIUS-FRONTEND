import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Housekeeping } from '../../housekeeping';

@Component({
  selector: 'app-inspection-tab',
  standalone: true,
  imports: [DatePipe, FormsModule],
  templateUrl: './inspection-tab.html',
  styleUrl: '../../housekeeping.scss'
})
export class HousekeepingInspectionTab {
  readonly tab = inject(Housekeeping);
}

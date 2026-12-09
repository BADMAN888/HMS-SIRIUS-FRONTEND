import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Housekeeping } from '../../housekeeping';

@Component({
  selector: 'app-tasks-tab',
  standalone: true,
  imports: [DatePipe, FormsModule, MatIconModule],
  templateUrl: './tasks-tab.html',
  styleUrl: '../../housekeeping.scss'
})
export class HousekeepingTasksTab {
  readonly tab = inject(Housekeeping);
}

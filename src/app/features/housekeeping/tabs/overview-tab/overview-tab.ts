import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Housekeeping } from '../../housekeeping';

@Component({
  selector: 'app-overview-tab',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './overview-tab.html',
  styleUrl: '../../housekeeping.scss'
})
export class HousekeepingOverviewTab {
  readonly tab = inject(Housekeeping);
}

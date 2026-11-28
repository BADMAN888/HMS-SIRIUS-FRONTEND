import { Component, Input } from '@angular/core';
import { GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { GroupTabPlaceholder } from '../group-tab-placeholder';

@Component({
  selector: 'app-accruals-tab',
  standalone: true,
  imports: [GroupTabPlaceholder],
  templateUrl: './accruals-tab.html',
  styleUrl: './accruals-tab.scss'
})
export class AccrualsTab {
  @Input() group: GroupBookingDetails | null = null;
}

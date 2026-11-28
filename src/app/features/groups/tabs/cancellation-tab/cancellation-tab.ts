import { Component, Input } from '@angular/core';
import { GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { GroupTabPlaceholder } from '../group-tab-placeholder';

@Component({
  selector: 'app-cancellation-tab',
  standalone: true,
  imports: [GroupTabPlaceholder],
  templateUrl: './cancellation-tab.html',
  styleUrl: './cancellation-tab.scss'
})
export class CancellationTab {
  @Input() group: GroupBookingDetails | null = null;
}

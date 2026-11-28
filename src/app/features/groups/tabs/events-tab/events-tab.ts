import { Component, Input } from '@angular/core';
import { GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { GroupTabPlaceholder } from '../group-tab-placeholder';

@Component({
  selector: 'app-events-tab',
  standalone: true,
  imports: [GroupTabPlaceholder],
  templateUrl: './events-tab.html',
  styleUrl: './events-tab.scss'
})
export class EventsTab {
  @Input() group: GroupBookingDetails | null = null;
}

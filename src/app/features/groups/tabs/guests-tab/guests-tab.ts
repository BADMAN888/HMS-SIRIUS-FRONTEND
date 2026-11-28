import { Component, Input } from '@angular/core';
import { GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { GroupTabPlaceholder } from '../group-tab-placeholder';

@Component({
  selector: 'app-guests-tab',
  standalone: true,
  imports: [GroupTabPlaceholder],
  templateUrl: './guests-tab.html',
  styleUrl: './guests-tab.scss'
})
export class GuestsTab {
  @Input() group: GroupBookingDetails | null = null;
}

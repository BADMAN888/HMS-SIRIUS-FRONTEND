import { Component, Input } from '@angular/core';
import { GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { GroupTabPlaceholder } from '../group-tab-placeholder';

@Component({
  selector: 'app-confirmation-tab',
  standalone: true,
  imports: [GroupTabPlaceholder],
  templateUrl: './confirmation-tab.html',
  styleUrl: './confirmation-tab.scss'
})
export class ConfirmationTab {
  @Input() group: GroupBookingDetails | null = null;
}

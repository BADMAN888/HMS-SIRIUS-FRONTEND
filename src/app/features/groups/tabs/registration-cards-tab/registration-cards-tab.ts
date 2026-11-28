import { Component, Input } from '@angular/core';
import { GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { GroupTabPlaceholder } from '../group-tab-placeholder';

@Component({
  selector: 'app-registration-cards-tab',
  standalone: true,
  imports: [GroupTabPlaceholder],
  templateUrl: './registration-cards-tab.html',
  styleUrl: './registration-cards-tab.scss'
})
export class RegistrationCardsTab {
  @Input() group: GroupBookingDetails | null = null;
}

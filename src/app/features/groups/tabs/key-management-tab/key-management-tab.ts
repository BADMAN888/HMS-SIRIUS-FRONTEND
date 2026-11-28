import { Component, Input } from '@angular/core';
import { GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { GroupTabPlaceholder } from '../group-tab-placeholder';

@Component({
  selector: 'app-key-management-tab',
  standalone: true,
  imports: [GroupTabPlaceholder],
  templateUrl: './key-management-tab.html',
  styleUrl: './key-management-tab.scss'
})
export class KeyManagementTab {
  @Input() group: GroupBookingDetails | null = null;
}

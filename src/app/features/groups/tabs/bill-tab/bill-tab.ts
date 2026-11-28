import { Component, Input } from '@angular/core';
import { GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { GroupTabPlaceholder } from '../group-tab-placeholder';

@Component({
  selector: 'app-bill-tab',
  standalone: true,
  imports: [GroupTabPlaceholder],
  templateUrl: './bill-tab.html',
  styleUrl: './bill-tab.scss'
})
export class BillTab {
  @Input() group: GroupBookingDetails | null = null;
}

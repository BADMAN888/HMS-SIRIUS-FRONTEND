import { Component, Input } from '@angular/core';
import { GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { GroupTabPlaceholder } from '../group-tab-placeholder';

@Component({
  selector: 'app-accrual-transfer-tab',
  standalone: true,
  imports: [GroupTabPlaceholder],
  templateUrl: './accrual-transfer-tab.html',
  styleUrl: './accrual-transfer-tab.scss'
})
export class AccrualTransferTab {
  @Input() group: GroupBookingDetails | null = null;
}

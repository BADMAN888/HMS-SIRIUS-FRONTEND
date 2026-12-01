import { Component, Input } from '@angular/core';
import { GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { GroupDocumentViewer } from '../group-document-viewer/group-document-viewer';

@Component({
  selector: 'app-confirmation-tab',
  standalone: true,
  imports: [GroupDocumentViewer],
  templateUrl: './confirmation-tab.html',
  styleUrl: './confirmation-tab.scss'
})
export class ConfirmationTab {
  @Input() group: GroupBookingDetails | null = null;
}

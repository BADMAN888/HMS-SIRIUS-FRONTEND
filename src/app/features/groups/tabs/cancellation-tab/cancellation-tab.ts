import { Component, Input } from '@angular/core';
import { GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { GroupDocumentViewer } from '../group-document-viewer/group-document-viewer';

@Component({
  selector: 'app-cancellation-tab',
  standalone: true,
  imports: [GroupDocumentViewer],
  templateUrl: './cancellation-tab.html',
  styleUrl: './cancellation-tab.scss'
})
export class CancellationTab {
  @Input() group: GroupBookingDetails | null = null;
}

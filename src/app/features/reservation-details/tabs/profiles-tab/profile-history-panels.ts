import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ProfileResponse } from '../../../../core/models/profile/profile-response.model';
import type { ProfilesTab } from './profiles-tab';
import { DatePicker } from '../../../../shared/date-picker/date-picker';

@Component({
  selector: 'app-profile-history-panels',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule, DatePicker],
  templateUrl: './profile-history-panels.html',
  styleUrl: './profile-history-panels.scss'
})
export class ProfileHistoryPanels {
  @Input({ required: true }) tab!: ProfilesTab;
  @Input({ required: true }) profile!: ProfileResponse;
}

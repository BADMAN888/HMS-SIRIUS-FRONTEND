import { DatePipe } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatOptionModule } from '@angular/material/core';
import type { ReservationTab } from './reservation-tab';

@Component({
  selector: 'app-reservation-guest-sections',
  standalone: true,
  imports: [DatePipe, FormsModule, MatAutocompleteModule, MatFormFieldModule, MatInputModule, MatOptionModule],
  templateUrl: './reservation-guest-sections.html',
  styleUrl: './reservation-guest-sections.scss'
})
export class ReservationGuestSections {
  @Input({ required: true }) tab!: ReservationTab;
}

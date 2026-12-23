import { Component, effect, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { CompanyBooking, CompanyGroup } from '../../core/services/company-finance.service';
import { CompanyPageBase } from './company-page.base';
import { CompanyNavigation } from './company-navigation';

@Component({
  selector: 'app-company-bookings', standalone: true, imports: [DatePipe, RouterLink, CompanyNavigation, MatIconModule],
  styleUrl: './company-page.scss',
  templateUrl: './company-bookings.html'
})
export class CompanyBookings extends CompanyPageBase {
  readonly bookings = signal<CompanyBooking[]>([]);
  readonly groups = signal<CompanyGroup[]>([]);
  readonly page = signal(0);
  readonly pages = signal(0);
  readonly loading = signal(false);
  previous(): void { this.page.update(p => Math.max(0, p - 1)); }
  next(): void { this.page.update(p => p + 1); }
  constructor() {
    super();
    effect(onCleanup => {
      const c = this.company(), h = this.hotelId(), p = this.page();
      this.bookings.set([]); this.groups.set([]);
      if (!c || !h) return;
      this.loading.set(true);
      const sub = forkJoin({ bookings: this.finance.bookings(c.id,h,p), groups: this.finance.groups(c.id,h) }).subscribe({
        next: data => { this.bookings.set(data.bookings.content); this.pages.set(data.bookings.totalPages);
          this.groups.set(data.groups); this.loading.set(false); },
        error: e => { this.loading.set(false); this.fail(e); }
      });
      onCleanup(() => sub.unsubscribe());
    });
  }
}

import { Component, Input } from '@angular/core';
import { GroupBookingDetails } from '../../../core/models/reservation/group-booking.model';

@Component({
  selector: 'app-group-tab-placeholder',
  standalone: true,
  template: `
    <section class="tab-placeholder" role="region" [attr.aria-label]="title">
      <p class="eyebrow">{{ title }}</p>
      @if (group) {
        <h2>{{ group.group.groupName }}</h2>
        <p>Group {{ group.group.reference }}</p>
      } @else {
        <h2>{{ title }}</h2>
        <p>Open a group in Group Card to work in this section.</p>
      }
      <div class="empty-state">This section is ready for its own workflow.</div>
    </section>
  `,
  styles: [`
    .tab-placeholder { display: grid; gap: 10px; min-height: 260px; padding: 24px; border: 1px solid #203c5a; border-radius: 14px; background: #0c1c30; color: #edf5ff; }
    .eyebrow { color: #67afe9; letter-spacing: .14em; font-size: 11px; margin: 0; font-weight: 700; }
    h2, p { margin: 0; }
    p:not(.eyebrow) { color: #8da9c8; }
    .empty-state { padding: 22px; color: #8da9c8; text-align: center; border: 1px dashed #28435e; border-radius: 9px; }
  `]
})
export class GroupTabPlaceholder {
  @Input() title = '';
  @Input() group: GroupBookingDetails | null = null;
}

import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-company-navigation', standalone: true, imports: [RouterLink, RouterLinkActive, MatIconModule],
  template: `
    <nav aria-label="Картка компанії">
      @for (tab of tabs; track tab.label) {
        <a [routerLink]="['/companies', slug(), ...tab.path]" routerLinkActive="active"
           [routerLinkActiveOptions]="{ exact: tab.path.length === 0 }" ariaCurrentWhenActive="page">
          <mat-icon>{{ tab.icon }}</mat-icon><span>{{ tab.label }}</span>
        </a>
      }
    </nav>
  `,
  styles: [`:host{display:block;min-width:0}nav{display:flex;flex-wrap:wrap;gap:7px;padding:8px;background:#0a192b;border:1px solid #203b58;border-radius:18px;margin-bottom:22px}
    nav a{display:inline-flex;align-items:center;gap:9px;padding:10px 15px;color:#9eb7d1;text-decoration:none;border:1px solid transparent;border-radius:11px;font-size:14px;font-weight:600}
    nav a:hover{background:#102b45;color:#e2efff}nav a.active{background:#123553;border-color:#28577b;color:#eff7ff}
    nav mat-icon{width:20px;height:20px;font-size:20px}@media(max-width:600px){nav a{padding:8px 10px;font-size:12px}}`]
})
export class CompanyNavigation {
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  readonly slug = computed(() => this.params().get('companyName') ?? '');
  readonly tabs = [
    { path: [], label: 'Компанія', icon: 'business' },
    { path: ['accrual'], label: 'Нарахування', icon: 'payments' },
    { path: ['bookings'], label: 'Бронювання', icon: 'event_note' },
    { path: ['transfers'], label: 'Перенесення', icon: 'swap_horiz' }
  ];
}

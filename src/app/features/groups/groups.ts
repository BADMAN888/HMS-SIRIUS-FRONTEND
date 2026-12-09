import { Component, DestroyRef, inject, OnInit, signal, SimpleChange } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { GroupBookingDetails } from '../../core/models/reservation/group-booking.model';
import { GroupBookingService } from '../../core/services/group-booking.service';
import { GroupCardTab } from './tabs/group-card-tab/group-card-tab';

type GroupsTabId = 'group-card' | 'accrual-transfer' | 'accruals' | 'confirmation' | 'cancellation' | 'registration-cards' | 'guests' | 'key-management' | 'events';
interface GroupsTab { id: GroupsTabId; label: string; }

@Component({
  selector: 'app-groups',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './groups.html',
  styleUrl: './groups.scss'
})
export class Groups implements OnInit {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly groupsApi = inject(GroupBookingService);
  private tabSubscriptions = new Subscription();
  private activeGroupTab: { group: GroupBookingDetails | null } | null = null;
  private activeGroupCard: GroupCardTab | null = null;
  readonly selectedGroup = signal<GroupBookingDetails | null>(null);
  readonly workspaceOpen = signal(false);
  readonly tabs: GroupsTab[] = [
    { id: 'group-card', label: 'Group Card' }, { id: 'accrual-transfer', label: 'Accrual Transfer' },
    { id: 'accruals', label: 'Accruals' }, { id: 'confirmation', label: 'Confirmation' },
    { id: 'cancellation', label: 'Cancellation' }, { id: 'registration-cards', label: 'Registration Cards' },
    { id: 'guests', label: 'Guests' }, { id: 'key-management', label: 'Key Management' }, { id: 'events', label: 'Events' }
  ];

  ngOnInit(): void {
    this.syncGroupFromUrl();
    this.router.events.pipe(filter(event => event instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.syncGroupFromUrl());
  }

  updateSelectedGroup(group: GroupBookingDetails | null): void {
    this.selectedGroup.set(group);
    this.workspaceOpen.set(group !== null);
    if (this.activeGroupTab) this.assignGroup(this.activeGroupTab, group);
    if (group && !this.router.url.includes(`/groups/${group.group.id}/`)) {
      void this.router.navigate(['/groups', group.group.id, 'group-card']);
    }
  }

  handleWorkspaceRequest(open: boolean): void {
    this.workspaceOpen.set(open);
    if (open) {
      this.selectedGroup.set(null);
      return;
    }
    this.selectedGroup.set(null);
    void this.router.navigate(['/groups']);
  }

  selectTab(tab: GroupsTabId): void {
    const groupId = this.selectedGroup()?.group.id ?? this.groupIdFromUrl();
    if (!groupId || tab === 'group-card' && !this.selectedGroup()) return;
    void this.router.navigate(['/groups', groupId, tab]);
  }

  onTabActivate(instance: unknown): void {
    this.tabSubscriptions.unsubscribe();
    this.tabSubscriptions = new Subscription();
    const groupId = this.groupIdFromUrl();
    if (instance instanceof GroupCardTab) {
      this.activeGroupTab = null;
      this.activeGroupCard = instance;
      this.tabSubscriptions.add(instance.selectedGroupChange.subscribe(group => this.updateSelectedGroup(group)));
      this.tabSubscriptions.add(instance.workspaceRequest.subscribe(open => this.handleWorkspaceRequest(open)));
      const selected = this.selectedGroup();
      if (groupId && selected?.group.id === groupId) instance.restoreGroupDetails(selected);
      return;
    }
    if (instance && typeof instance === 'object' && 'group' in instance) {
      this.activeGroupTab = instance as { group: GroupBookingDetails | null };
      this.assignGroup(this.activeGroupTab, this.selectedGroup());
    }
  }

  onTabDeactivate(): void { this.tabSubscriptions.unsubscribe(); this.activeGroupTab = null; this.activeGroupCard = null; }

  groupIdFromUrl(): number | null {
    const match = this.router.url.match(/^\/groups\/(\d+)(?:\/|$)/);
    return match ? Number(match[1]) : null;
  }

  private assignGroup(target: { group: GroupBookingDetails | null }, group: GroupBookingDetails | null): void {
    const previous = target.group;
    target.group = group;
    const lifecycle = target as typeof target & { ngOnChanges?: (changes: Record<string, SimpleChange>) => void };
    lifecycle.ngOnChanges?.({ group: new SimpleChange(previous, group, previous === null) });
  }

  private syncGroupFromUrl(): void {
    const id = this.groupIdFromUrl();
    if (!id) {
      this.selectedGroup.set(null);
      this.workspaceOpen.set(false);
      return;
    }
    if (this.selectedGroup()?.group.id === id) return;
    this.groupsApi.get(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: group => {
        this.selectedGroup.set(group);
        this.workspaceOpen.set(true);
        if (this.activeGroupTab) this.assignGroup(this.activeGroupTab, group);
        if (this.activeGroupCard) this.activeGroupCard.restoreGroupDetails(group);
      },
      error: () => { this.selectedGroup.set(null); this.workspaceOpen.set(false); void this.router.navigate(['/groups']); }
    });
  }
}

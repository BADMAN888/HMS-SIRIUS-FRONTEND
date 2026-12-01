import { Component, signal } from '@angular/core';
import { GroupBookingDetails } from '../../core/models/reservation/group-booking.model';
import { GroupCardTab } from './tabs/group-card-tab/group-card-tab';
import { AccrualTransferTab } from './tabs/accrual-transfer-tab/accrual-transfer-tab';
import { AccrualsTab } from './tabs/accruals-tab/accruals-tab';
import { BillTab } from './tabs/bill-tab/bill-tab';
import { ConfirmationTab } from './tabs/confirmation-tab/confirmation-tab';
import { CancellationTab } from './tabs/cancellation-tab/cancellation-tab';
import { RegistrationCardsTab } from './tabs/registration-cards-tab/registration-cards-tab';
import { GuestsTab } from './tabs/guests-tab/guests-tab';
import { KeyManagementTab } from './tabs/key-management-tab/key-management-tab';
import { EventsTab } from './tabs/events-tab/events-tab';

type GroupsTabId =
  | 'group-card'
  | 'accrual-transfer'
  | 'accruals'
  | 'bill'
  | 'confirmation'
  | 'cancellation'
  | 'registration-cards'
  | 'guests'
  | 'key-management'
  | 'events';

interface GroupsTab {
  id: GroupsTabId;
  label: string;
}

@Component({
  selector: 'app-groups',
  standalone: true,
  imports: [
    GroupCardTab,
    AccrualTransferTab,
    AccrualsTab,
    BillTab,
    ConfirmationTab,
    CancellationTab,
    RegistrationCardsTab,
    GuestsTab,
    KeyManagementTab,
    EventsTab
  ],
  templateUrl: './groups.html',
  styleUrl: './groups.scss'
})
export class Groups {
  readonly activeTab = signal<GroupsTabId>('group-card');
  readonly selectedGroup = signal<GroupBookingDetails | null>(null);
  readonly workspaceOpen = signal(false);
  readonly requestedFolioId = signal<number | null>(null);

  readonly tabs: GroupsTab[] = [
    { id: 'group-card', label: 'Group Card' },
    { id: 'accrual-transfer', label: 'Accrual Transfer' },
    { id: 'accruals', label: 'Accruals' },
    { id: 'bill', label: 'Bill' },
    { id: 'confirmation', label: 'Confirmation' },
    { id: 'cancellation', label: 'Cancellation' },
    { id: 'registration-cards', label: 'Registration Cards' },
    { id: 'guests', label: 'Guests' },
    { id: 'key-management', label: 'Key Management' },
    { id: 'events', label: 'Events' }
  ];

  updateSelectedGroup(group: GroupBookingDetails | null): void {
    this.selectedGroup.set(group);
    this.requestedFolioId.set(null);
    this.workspaceOpen.set(group !== null);
    if (group) this.activeTab.set('group-card');
  }

  openGroupFolio(folioId: number): void {
    this.requestedFolioId.set(folioId);
    this.activeTab.set('bill');
  }

  handleWorkspaceRequest(open: boolean): void {
    this.workspaceOpen.set(open);
    if (open) {
      this.selectedGroup.set(null);
      this.activeTab.set('group-card');
    }
  }

  selectTab(tab: GroupsTabId): void {
    if (!this.selectedGroup() && tab !== 'group-card') return;
    if (tab === 'bill') this.requestedFolioId.set(null);
    this.activeTab.set(tab);
  }
}

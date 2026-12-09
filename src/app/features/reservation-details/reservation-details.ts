import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { DatePipe } from '@angular/common';
import {
  GuestProfileDraftIntent,
  GuestProfileWorkflowService
} from '../../core/services/guest-profile-workflow.service';

import { ReservationTab } from './tabs/reservation-tab/reservation-tab';
import { ProfilesTab } from './tabs/profiles-tab/profiles-tab';
import { AccrualTab } from './tabs/accrual-tab/accrual-tab';
import { RegistrationFormTab } from './tabs/registration-form-tab/registration-form-tab';
import { ConfirmationTab } from './tabs/confirmation-tab/confirmation-tab';
import { KeyCardsTab } from './tabs/key-cards-tab/key-cards-tab';
import { ReservationService } from '../../core/services/reservation.service';
import { ReservationHistoryResponse } from '../../core/models/reservation/reservation-history-response.model';
import { Subscription } from 'rxjs';

type ReservationDetailsTab =
  | 'reservation'
  | 'profiles'
  | 'accrual'
  | 'registration-form'
  | 'confirmation'
  | 'key-cards';

@Component({
  selector: 'app-reservation-details',
  standalone: true,
  imports: [
    MatIconModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    DatePipe,
  ],
  templateUrl: './reservation-details.html',
  styleUrl: './reservation-details.scss'
})
export class ReservationDetails implements OnInit {
  readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly guestProfileWorkflow = inject(GuestProfileWorkflowService);
  private readonly reservationService = inject(ReservationService);
  private currentReservationId: string | null = null;

  readonly profileToSelect = signal<number | null>(null);
  readonly historyOpen = signal(false);
  readonly historyLoading = signal(false);
  readonly historyError = signal(false);
  readonly history = signal<ReservationHistoryResponse[]>([]);
  private historyRequestVersion = 0;
  private tabSubscriptions = new Subscription();

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const reservationId = params.get('id');
      this.historyRequestVersion++;
      this.historyLoading.set(false);
      this.historyError.set(false);
      if (this.currentReservationId !== null && reservationId !== this.currentReservationId) {
        this.profileToSelect.set(null);
      }
      this.currentReservationId = reservationId;
      this.historyOpen.set(false);
    });
  }

  openHistory(): void {
    const id = Number(this.currentReservationId);
    if (!Number.isInteger(id) || id <= 0) return;
    const requestVersion = ++this.historyRequestVersion;
    this.historyOpen.set(true);
    this.historyLoading.set(true);
    this.historyError.set(false);
    this.reservationService.getHistory(id).subscribe({
      next: items => {
        if (requestVersion !== this.historyRequestVersion || id !== Number(this.currentReservationId)) return;
        this.history.set(items);
        this.historyLoading.set(false);
      },
      error: () => {
        if (requestVersion !== this.historyRequestVersion || id !== Number(this.currentReservationId)) return;
        this.historyError.set(true);
        this.historyLoading.set(false);
      }
    });
  }

  closeHistory(): void { this.historyOpen.set(false); }

  historyField(field: string): string {
    const labels: Record<string, string> = {
      reservation: 'Бронювання', checkIn: 'Заїзд', checkOut: 'Виїзд', room: 'Номер',
      adults: 'Дорослі', children: 'Діти', guestName: 'Ім’я гостя', guestPhone: 'Телефон',
      guestEmail: 'Email', roomLocked: 'Закріплення номера', taxStatus: 'Податковий статус',
      externalBookingNumber: 'Зовнішній номер бронювання', bookingSource: 'Джерело бронювання',
      sourceCompany: 'Компанія джерела', operatorCompany: 'Компанія оператора', rate: 'Тариф',
      paymentCategory: 'Категорія оплати', guests: 'Гості', primaryGuest: 'Основний гість',
      status: 'Статус', cancellationReason: 'Причина скасування'
      , breakfastServed: 'Подані сніданки', comment: 'Коментар'
    };
    return labels[field] ?? field;
  }

  historyAction(action: string): string {
    const labels: Record<string, string> = {
      CREATED: 'Створив бронювання', UPDATED: 'Змінив бронювання', CANCELLED: 'Скасував бронювання',
      CHECKED_IN: 'Зареєстрував заїзд', CHECKED_OUT: 'Зареєстрував виїзд', NO_SHOW: 'Позначив незаїзд'
      , COMMENT_ADDED: 'Додав коментар', COMMENT_UPDATED: 'Змінив коментар', COMMENT_DELETED: 'Видалив коментар'
    };
    return labels[action] ?? action;
  }

  selectTab(tab: ReservationDetailsTab): void {
    void this.router.navigate([tab], { relativeTo: this.route });
  }

  onTabActivate(instance: unknown): void {
    this.tabSubscriptions.unsubscribe();
    this.tabSubscriptions = new Subscription();
    if (instance instanceof ReservationTab) {
      instance.active = true;
      this.tabSubscriptions.add(instance.createGuestProfile.subscribe(intent => this.createGuestProfile(intent)));
      this.tabSubscriptions.add(instance.openGuestProfile.subscribe(profileId => this.openGuestProfile(profileId)));
      this.tabSubscriptions.add(instance.openHistory.subscribe(() => this.openHistory()));
    } else if (instance instanceof ProfilesTab) {
      instance.active = true;
      instance.profileToSelect = this.profileToSelect();
      this.tabSubscriptions.add(instance.returnToReservation.subscribe(() => this.returnToReservation()));
    }
  }

  onTabDeactivate(instance: unknown): void {
    this.tabSubscriptions.unsubscribe();
    if (instance instanceof ReservationTab || instance instanceof ProfilesTab) instance.active = false;
  }

  createGuestProfile(
    intent: Omit<GuestProfileDraftIntent, 'requestId' | 'returnToReservation'>
  ): void {
    this.guestProfileWorkflow.start(intent);
    this.selectTab('profiles');
  }

  returnToReservation(): void {
    this.selectTab('reservation');
  }

  openGuestProfile(profileId: number): void {
    this.profileToSelect.set(profileId);
    this.selectTab('profiles');
  }
}

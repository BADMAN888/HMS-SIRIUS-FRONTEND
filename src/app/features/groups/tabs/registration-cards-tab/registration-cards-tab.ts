import { HttpErrorResponse } from '@angular/common/http';
import { Component, Input, OnChanges, OnDestroy, SimpleChanges, computed, inject, signal } from '@angular/core';
import { catchError, forkJoin, map, of } from 'rxjs';
import { GroupBookingDetails } from '../../../../core/models/reservation/group-booking.model';
import { ReservationResponse } from '../../../../core/models/reservation/reservation-response.model';
import { ReservationService } from '../../../../core/services/reservation.service';

type RegistrationCardFormat = 'PDF' | 'DOCX' | 'XLSX';

export interface GroupRegistrationCardItem {
  reservationId: number;
  roomNumber: string;
  confirmationNumber: string;
  guestName: string;
  loading: boolean;
  downloading: boolean;
  previewUrl: string | null;
  error: string | null;
}

@Component({
  selector: 'app-registration-cards-tab',
  standalone: true,
  imports: [],
  templateUrl: './registration-cards-tab.html',
  styleUrl: './registration-cards-tab.scss'
})
export class RegistrationCardsTab implements OnChanges, OnDestroy {
  private readonly reservationService = inject(ReservationService);

  @Input() group: GroupBookingDetails | null = null;

  readonly format = signal<RegistrationCardFormat>('PDF');
  readonly previewWidth = signal(80);
  readonly cards = signal<GroupRegistrationCardItem[]>([]);
  readonly globalError = signal<string | null>(null);
  private readonly objectUrls: string[] = [];
  private loadSequence = 0;

  readonly readyCards = computed(() => this.cards().filter(card => !!card.previewUrl));
  readonly isAnyLoading = computed(() => this.cards().some(card => card.loading));

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['group']) {
      this.loadCards();
    }
  }

  ngOnDestroy(): void {
    this.revokeObjectUrls();
  }

  private loadCards(): void {
    this.loadSequence++;
    const currentSeq = this.loadSequence;
    this.revokeObjectUrls();
    this.globalError.set(null);

    const reservations = (this.group?.reservations ?? []).map(item => item.reservation);
    if (reservations.length === 0) {
      this.cards.set([]);
      return;
    }

    this.cards.set(
      reservations.map(reservation => ({
        reservationId: reservation.id,
        roomNumber: reservation.room?.roomNumber || '—',
        confirmationNumber: reservation.confirmationNumber || '',
        guestName: this.resolveGuestName(reservation),
        loading: true,
        downloading: false,
        previewUrl: null,
        error: null
      }))
    );

    const requests = reservations.map(reservation =>
      this.reservationService.getRegistrationCardPreview(reservation.id).pipe(
        map(blob => ({ reservationId: reservation.id, blob, error: null as string | null })),
        catchError(err => of({
          reservationId: reservation.id,
          blob: null as Blob | null,
          error: null as string | null,
          httpError: err as HttpErrorResponse
        }))
      )
    );

    forkJoin(requests).subscribe(results => {
      if (currentSeq !== this.loadSequence) return;
      for (const result of results) {
        if (result.blob) {
          const url = URL.createObjectURL(result.blob);
          this.objectUrls.push(url);
          this.updateCard(result.reservationId, { loading: false, previewUrl: url, error: null });
        } else if ('httpError' in result && result.httpError) {
          this.resolveHttpError(result.httpError, 'Не вдалося сформувати реєстраційну карту.', message => {
            if (currentSeq === this.loadSequence) {
              this.updateCard(result.reservationId, { loading: false, error: message });
            }
          });
        }
      }
    });
  }

  downloadOne(card: GroupRegistrationCardItem): void {
    if (card.downloading) return;
    this.updateCard(card.reservationId, { downloading: true, error: null });
    this.reservationService.getRegistrationCard(card.reservationId, this.format()).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `registration-card-${card.reservationId}.${this.format().toLowerCase()}`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.updateCard(card.reservationId, { downloading: false });
      },
      error: error => {
        this.resolveHttpError(error, 'Не вдалося завантажити реєстраційну карту.', message => {
          this.updateCard(card.reservationId, { downloading: false, error: message });
        });
      }
    });
  }

  printOne(card: GroupRegistrationCardItem): void {
    if (!card.previewUrl) return;
    this.openPrintWindow(
      `Реєстраційна карта · Номер ${card.roomNumber}`,
      [{ src: card.previewUrl, alt: `Реєстраційна карта ${card.reservationId}` }]
    );
  }

  printAll(): void {
    const ready = this.readyCards();
    if (ready.length === 0) return;
    this.openPrintWindow(
      `Реєстраційні карти групи (${ready.length})`,
      ready.map(card => ({
        src: card.previewUrl!,
        alt: `Реєстраційна карта · Номер ${card.roomNumber}`
      }))
    );
  }

  private openPrintWindow(title: string, images: Array<{ src: string; alt: string }>): void {
    this.globalError.set(null);
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.globalError.set('Дозвольте спливаюче вікно, щоб надрукувати документи.');
      return;
    }

    printWindow.document.title = title;
    const style = printWindow.document.createElement('style');
    style.textContent =
      '@page { margin: 0; } body { margin: 0; } img { display: block; width: 100%; page-break-after: always; } img:last-child { page-break-after: auto; }';
    printWindow.document.head.appendChild(style);

    const loadPromises = images.map(item => new Promise<void>(resolve => {
      const img = printWindow.document.createElement('img');
      img.alt = item.alt;
      img.onload = () => resolve();
      img.onerror = () => resolve();
      img.src = item.src;
      printWindow.document.body.appendChild(img);
    }));

    printWindow.onafterprint = () => printWindow.close();
    Promise.all(loadPromises).then(() => {
      printWindow.focus();
      printWindow.print();
    });
  }

  private updateCard(reservationId: number, patch: Partial<GroupRegistrationCardItem>): void {
    this.cards.update(items =>
      items.map(item => (item.reservationId === reservationId ? { ...item, ...patch } : item))
    );
  }

  private resolveGuestName(reservation: ReservationResponse): string {
    const primary = reservation.primaryGuest;
    const fromProfile = primary
      ? [primary.lastName, primary.firstName, primary.middleName].filter(Boolean).join(' ').trim()
      : '';
    return fromProfile || reservation.guestName || 'Гість не вказаний';
  }

  private revokeObjectUrls(): void {
    while (this.objectUrls.length > 0) {
      const url = this.objectUrls.pop();
      if (url) URL.revokeObjectURL(url);
    }
  }

  private resolveHttpError(error: HttpErrorResponse, fallback: string, apply: (msg: string) => void): void {
    if (error.error instanceof Blob) {
      error.error.text().then(body => {
        try {
          apply(JSON.parse(body).message ?? fallback);
        } catch {
          apply(fallback);
        }
      });
      return;
    }
    apply(error.error?.message ?? fallback);
  }
}

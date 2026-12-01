import { HttpErrorResponse } from '@angular/common/http';
import { Component, Input, OnChanges, OnDestroy, SimpleChanges, inject, signal } from '@angular/core';
import { GroupBookingService } from '../../../../core/services/group-booking.service';

export type GroupDocumentFormat = 'PDF' | 'DOCX' | 'XLSX';
export type GroupDocumentKind = 'confirmation' | 'cancellation';

@Component({
  selector: 'app-group-document-viewer',
  standalone: true,
  imports: [],
  templateUrl: './group-document-viewer.html',
  styleUrl: './group-document-viewer.scss'
})
export class GroupDocumentViewer implements OnChanges, OnDestroy {
  private readonly groupBookingService = inject(GroupBookingService);

  @Input() groupId: number | null = null;
  @Input() kind: GroupDocumentKind = 'confirmation';
  @Input() title = '';
  @Input() filePrefix = 'group-document';

  readonly format = signal<GroupDocumentFormat>('PDF');
  readonly previewWidth = signal(80);
  readonly previewUrl = signal<string | null>(null);
  readonly loadingPreview = signal(false);
  readonly downloading = signal(false);
  readonly error = signal<string | null>(null);
  private previewObjectUrl: string | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['groupId'] || changes['kind']) {
      this.loadPreview();
    }
  }

  ngOnDestroy(): void {
    this.revokePreviewUrl();
  }

  private loadPreview(): void {
    this.revokePreviewUrl();
    this.previewUrl.set(null);
    this.error.set(null);
    const id = this.groupId;
    if (!id) {
      this.loadingPreview.set(false);
      this.error.set('Спочатку збережіть групове бронювання, щоб сформувати документ.');
      return;
    }

    this.loadingPreview.set(true);
    const request$ = this.kind === 'confirmation'
      ? this.groupBookingService.getConfirmationPreview(id)
      : this.groupBookingService.getCancellationPreview(id);

    request$.subscribe({
      next: blob => {
        this.previewObjectUrl = URL.createObjectURL(blob);
        this.previewUrl.set(this.previewObjectUrl);
        this.loadingPreview.set(false);
      },
      error: error => {
        this.loadingPreview.set(false);
        this.setError(error, 'Не вдалося завантажити перегляд документа.');
      }
    });
  }

  download(): void {
    const id = this.groupId;
    if (!id || this.downloading()) return;
    this.downloading.set(true);
    this.error.set(null);

    const request$ = this.kind === 'confirmation'
      ? this.groupBookingService.getConfirmationDocument(id, this.format())
      : this.groupBookingService.getCancellationDocument(id, this.format());

    request$.subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${this.filePrefix}-${id}.${this.format().toLowerCase()}`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.downloading.set(false);
      },
      error: error => {
        this.downloading.set(false);
        this.setError(error, 'Не вдалося завантажити документ.');
      }
    });
  }

  print(): void {
    if (!this.previewObjectUrl) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.error.set('Дозвольте спливаюче вікно, щоб надрукувати документ.');
      return;
    }

    printWindow.document.title = this.title;
    printWindow.document.body.style.margin = '0';
    const image = printWindow.document.createElement('img');
    image.alt = this.title;
    image.style.width = '100%';
    image.onload = () => {
      printWindow.focus();
      printWindow.print();
    };
    printWindow.onafterprint = () => printWindow.close();
    image.src = this.previewObjectUrl;
    printWindow.document.body.appendChild(image);
  }

  private revokePreviewUrl(): void {
    if (this.previewObjectUrl) {
      URL.revokeObjectURL(this.previewObjectUrl);
      this.previewObjectUrl = null;
    }
  }

  private setError(error: HttpErrorResponse, fallback: string): void {
    if (error.error instanceof Blob) {
      error.error.text().then(body => {
        try {
          this.error.set(JSON.parse(body).message ?? fallback);
        } catch {
          this.error.set(fallback);
        }
      });
      return;
    }
    this.error.set(error.error?.message ?? fallback);
  }
}

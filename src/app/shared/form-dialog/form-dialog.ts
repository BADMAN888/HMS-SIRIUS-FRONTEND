import { afterNextRender, Component, ElementRef, input, output, viewChild } from '@angular/core';

@Component({
  selector: 'app-form-dialog', standalone: true,
  template: `<dialog #dialog (cancel)="cancel($event)" (click)="backdrop($event)" aria-labelledby="dialog-title">
    <div class="dialog-content">
      <header><h3 id="dialog-title">{{ title() }}</h3><button type="button" aria-label="Закрити" (click)="closed.emit()">×</button></header>
      <ng-content />
    </div>
  </dialog>`,
  styleUrl: './form-dialog.scss'
})
export class FormDialog {
  readonly title = input.required<string>();
  readonly closed = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  constructor() { afterNextRender(() => this.dialog().nativeElement.showModal()); }
  cancel(event: Event): void { event.preventDefault(); this.closed.emit(); }
  backdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.closed.emit();
  }
}

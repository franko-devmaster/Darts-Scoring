import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';

/** Question qui interrompt un parcours. Tout bouton projeté ferme le dialogue. */
@Component({
  selector: 'app-dialog',
  template: `
    <dialog #dialog [attr.aria-label]="question()">
      <p>{{ question() }}</p>
      <form method="dialog"><ng-content /></form>
    </dialog>
  `,
  styleUrl: './dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogComponent {
  readonly question = input.required<string>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(): void {
    this.dialog().nativeElement.showModal();
  }
}

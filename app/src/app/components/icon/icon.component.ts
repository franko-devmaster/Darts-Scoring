import { ChangeDetectionStrategy, Component, input } from '@angular/core';

const PATHS = {
  add: 'M12 5v14M5 12h14',
  up: 'M12 19V5M6 11l6-6 6 6',
  remove: 'M6 6l12 12M18 6L6 18',
  undo: 'M9 4L4 9l5 5M4 9h10a5.5 5.5 0 0 1 0 11h-3',
  camera: 'M3 8h4l2-3h6l2 3h4v11H3zM12 10a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4',
} as const;

/** Icône décorative : le bouton qui la contient porte le libellé. */
@Component({
  selector: 'app-icon',
  template: `
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path
        [attr.d]="paths[name()]"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  `,
  styles: `
    :host {
      display: grid;
      flex: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconComponent {
  readonly name = input.required<keyof typeof PATHS>();
  protected readonly paths = PATHS;
}

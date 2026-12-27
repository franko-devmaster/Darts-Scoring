import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Photo ronde d'un joueur, ou son initiale. Décoratif : le prénom est toujours écrit à côté. */
@Component({
  selector: 'app-avatar',
  template: `
    @if (photo(); as photo) {
      <img [src]="photo" alt="" />
    } @else {
      {{ initial() }}
    }
  `,
  styles: `
    :host {
      display: grid;
      flex: none;
      place-items: center;
      width: var(--avatar, 40px);
      height: var(--avatar, 40px);
      overflow: hidden;
      border-radius: 50%;
      background: var(--color-line);
      color: var(--color-cream);
      font: 700 calc(var(--avatar, 40px) * 0.46) / 1 var(--font-title);
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
})
export class AvatarComponent {
  readonly name = input.required<string>();
  readonly photo = input<string>();
  protected readonly initial = computed(() => [...this.name().trim()][0]?.toUpperCase() ?? '');
}

import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DialogComponent } from '../../components/dialog/dialog.component';
import { GameDatastore } from '../../datastore/game.datastore';
import { Checkout } from '../../game/replay';

const MAX_PLAYERS = 4;

@Component({
  selector: 'app-preparation',
  imports: [DialogComponent, ReactiveFormsModule, RouterLink],
  templateUrl: './preparation.page.html',
  styleUrl: './preparation.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreparationPage {
  /** Fourni par les `data` de la route. */
  readonly start = input.required<number>();

  private readonly store = inject(GameDatastore);
  private readonly router = inject(Router);

  protected readonly guestName = new FormControl('', { nonNullable: true });
  protected readonly players = signal<string[]>([]);
  protected readonly out = signal<Checkout | null>(null);
  protected readonly inProgress = computed(() => this.store.game() !== null);
  protected readonly full = computed(() => this.players().length >= MAX_PLAYERS);
  protected readonly missing = computed(() => {
    if (!this.players().length) return 'Ajoutez au moins un joueur.';
    return this.out() ? '' : 'Choisissez la sortie.';
  });

  protected addGuest(): void {
    const name = this.guestName.value.trim();
    if (!name || this.full()) return;
    this.players.update((players) => [...players, name]);
    this.guestName.reset();
  }

  protected remove(index: number): void {
    this.players.update((players) => players.filter((_, i) => i !== index));
  }

  protected moveUp(index: number): void {
    this.players.update((players) => {
      const next = [...players];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      return next;
    });
  }

  protected begin(): void {
    const out = this.out();
    if (!out || this.missing()) return;
    void this.store.start(
      { start: this.start(), out, legs: 1, sets: 1 },
      this.players().map((name) => ({ name })),
    );
    void this.router.navigateByUrl('/jeu');
  }
}

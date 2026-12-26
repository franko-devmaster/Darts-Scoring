import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ChoiceComponent, OUT_OPTIONS } from '../../components/choice/choice.component';
import { DialogComponent } from '../../components/dialog/dialog.component';
import { IconComponent } from '../../components/icon/icon.component';
import { SetsFormComponent } from '../../components/sets-form/sets-form.component';
import { GameDatastore } from '../../datastore/game.datastore';
import { PlayerDatastore } from '../../datastore/player.datastore';
import { SettingsDatastore } from '../../datastore/settings.datastore';
import { GamePlayer } from '../../db/flechettes-db';
import { Checkout, GameConfig } from '../../game/replay';
import { WORLD_CHAMPIONSHIP_ROUNDS, worldChampionshipConfig } from '../../game/world-championship';

export type GameMode = 'rapide' | 'sets' | 'championnat';

@Component({
  selector: 'app-preparation',
  imports: [
    ChoiceComponent,
    DialogComponent,
    IconComponent,
    ReactiveFormsModule,
    RouterLink,
    SetsFormComponent,
  ],
  templateUrl: './preparation.page.html',
  styleUrl: './preparation.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreparationPage {
  /** Fournis par les `data` de la route. */
  readonly mode = input.required<GameMode>();
  readonly start = input(501);

  private readonly store = inject(GameDatastore);
  private readonly settings = inject(SettingsDatastore);
  protected readonly registered = inject(PlayerDatastore);
  private readonly router = inject(Router);

  protected readonly outs = OUT_OPTIONS;
  protected readonly rounds = WORLD_CHAMPIONSHIP_ROUNDS.map(({ name }, value) => ({
    value,
    label: name,
  }));

  protected readonly guestName = new FormControl('', { nonNullable: true });
  /** Au départ, les joueurs enregistrés de la dernière partie. */
  protected readonly players = linkedSignal<GamePlayer[]>(() =>
    this.settings
      .lastPlayers()
      .flatMap((id) => this.registered.players().find((player) => player.id === id) ?? [])
      .slice(0, this.maxPlayers()),
  );
  protected readonly available = computed(() =>
    this.registered
      .players()
      .filter(({ id }) => !this.players().some((player) => player.id === id)),
  );
  protected readonly out = signal<Checkout | null>(null);
  protected readonly round = signal<number | null>(0);
  protected readonly setsConfig = linkedSignal(() => this.settings.setsDefaults());

  protected readonly title = computed(
    () =>
      ({
        rapide: `Partie rapide ${this.start()}`,
        sets: 'Partie en sets',
        championnat: 'Championnat du monde',
      })[this.mode()],
  );
  protected readonly maxPlayers = computed(() => (this.mode() === 'championnat' ? 2 : 4));
  protected readonly full = computed(() => this.players().length >= this.maxPlayers());
  protected readonly inProgress = computed(() => this.store.game() !== null);

  /** Format choisi, null tant qu'un choix manque. */
  protected readonly config = computed<GameConfig | null>(() => {
    const out = this.out();
    switch (this.mode()) {
      case 'rapide':
        return out && { start: this.start(), out, legs: 1, sets: 1 };
      case 'sets':
        return this.setsConfig();
      case 'championnat':
        return worldChampionshipConfig(this.round() ?? 0);
    }
  });
  protected readonly missing = computed(() => {
    if (this.mode() === 'championnat' && !this.full()) return 'Il faut deux joueurs.';
    if (!this.players().length) return 'Ajoutez au moins un joueur.';
    return this.config() ? '' : 'Choisissez la sortie.';
  });

  protected add(player: GamePlayer): void {
    if (!this.full()) this.players.update((players) => [...players, player]);
  }

  protected addGuest(): void {
    const name = this.guestName.value.trim();
    if (!name || this.full()) return;
    this.add({ name });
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
    const config = this.config();
    if (!config || this.missing()) return;
    const players = this.players();
    void this.store.start(config, players);
    void this.settings.setLastPlayers(players.flatMap(({ id }) => id ?? []));
    void this.router.navigateByUrl('/jeu');
  }
}

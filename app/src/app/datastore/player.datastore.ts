import { computed, inject, Injectable, signal } from '@angular/core';
import { Player } from '../db/flechettes-db';
import { PlayerRepository } from '../db/player.repository';

export type PlayerError = 'empty' | 'duplicate' | 'storage';

const sameName = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' }) === 0;

@Injectable({ providedIn: 'root' })
export class PlayerDatastore {
  private readonly repository = inject(PlayerRepository);
  private readonly _players = signal<Player[]>([]);

  /** Joueurs enregistrés, par ordre alphabétique. */
  readonly players = this._players.asReadonly();

  private readonly photos = computed(
    () => new Map(this._players().map(({ id, photo }) => [id, photo])),
  );

  /** Photo d'un joueur ; aucune pour un invité. */
  photoOf(id: number | undefined): string | undefined {
    return id === undefined ? undefined : this.photos().get(id);
  }

  async load(): Promise<void> {
    try {
      this.set(await this.repository.all());
    } catch {
      // L'application reste utilisable avec des invités.
    }
  }

  async add(name: string): Promise<PlayerError | null> {
    const trimmed = name.trim();
    return this.change(trimmed, undefined, async () => {
      const player = await this.repository.add(trimmed);
      this.set([...this._players(), player]);
    });
  }

  async rename(id: number, name: string): Promise<PlayerError | null> {
    const trimmed = name.trim();
    return this.change(trimmed, id, async () => {
      await this.repository.rename(id, trimmed);
      this.set(this._players().map((item) => (item.id === id ? { ...item, name: trimmed } : item)));
    });
  }

  /** Sans photo, retire celle du joueur. */
  async setPhoto(id: number, photo?: string): Promise<PlayerError | null> {
    try {
      await this.repository.setPhoto(id, photo);
      this.set(this._players().map((item) => (item.id === id ? { ...item, photo } : item)));
      return null;
    } catch {
      return 'storage';
    }
  }

  /** Supprime aussi les statistiques du joueur. */
  async remove(id: number): Promise<PlayerError | null> {
    try {
      await this.repository.remove(id);
      this.set(this._players().filter((player) => player.id !== id));
      return null;
    } catch {
      return 'storage';
    }
  }

  private async change(
    name: string,
    id: number | undefined,
    write: () => Promise<void>,
  ): Promise<PlayerError | null> {
    if (!name) return 'empty';
    if (this._players().some((other) => other.id !== id && sameName(other.name, name)))
      return 'duplicate';
    try {
      await write();
      return null;
    } catch {
      return 'storage';
    }
  }

  private set(players: Player[]): void {
    this._players.set([...players].sort((a, b) => a.name.localeCompare(b.name, 'fr')));
  }
}

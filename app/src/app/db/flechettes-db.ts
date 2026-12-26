import { Injectable, OnDestroy } from '@angular/core';
import { Dexie, Table } from 'dexie';
import { Dart, GameConfig } from '../game/replay';

export interface GamePlayer {
  name: string;
}

/** Partie en cours. Les fléchettes sont la seule source, tout le reste vient de `replay()`. */
export interface CurrentGame {
  config: GameConfig;
  players: GamePlayer[];
  darts: Dart[];
}

@Injectable({ providedIn: 'root' })
export class FlechettesDb extends Dexie implements OnDestroy {
  /** Une ligne au plus, sous la clé `1`. */
  readonly currentGame!: Table<CurrentGame, number>;

  constructor() {
    super('flechettes');
    this.version(1).stores({ currentGame: '' });
  }

  ngOnDestroy(): void {
    this.close();
  }
}

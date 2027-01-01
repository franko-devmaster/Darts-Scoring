import { Injectable, OnDestroy } from '@angular/core';
import { Dexie, Table } from 'dexie';
import { Dart, GameConfig } from '../game/replay';
import { PlayerResult } from '../game/stats';

export interface Player {
  id: number;
  name: string;
  /** Identifie le joueur sur tous les appareils : `id` ne vaut que sur celui-ci. */
  createdAt: string;
  /** Autres `createdAt` du même joueur, créé séparément sur plusieurs appareils puis fusionné. */
  aliases?: string[];
  /** Date du dernier changement de prénom. */
  renamedAt?: string;
  /** Image JPEG carrée, en `data:`. */
  photo?: string;
}

export interface GamePlayer {
  /** Absent pour un invité. */
  id?: number;
  name: string;
}

/** Partie terminée d'un joueur enregistré. */
export interface Result extends PlayerResult {
  id?: number;
  playerId: number;
  date: string;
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

  /** Une ligne par réglage, sous sa clé. */
  readonly settings!: Table<unknown, string>;

  readonly players!: Table<Player, number>;

  readonly results!: Table<Result, number>;

  constructor() {
    super('flechettes');
    this.version(1).stores({ currentGame: '' });
    this.version(2).stores({ settings: '' });
    this.version(3).stores({ players: '++id', results: '++id, playerId' });
  }

  ngOnDestroy(): void {
    this.close();
  }
}

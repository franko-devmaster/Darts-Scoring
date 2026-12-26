/** Une fléchette : multiplicateur `m` et valeur `v` (0 = loupé ; 25 et 50 toujours avec `m` = 1). */
export interface Dart {
  m: 1 | 2 | 3;
  v: number;
  /** Point touché sur la cible, seulement pour le réafficher pendant la volée. */
  x?: number;
  y?: number;
}

export type Checkout = 'single' | 'double';

export interface GameConfig {
  start: number;
  out: Checkout;
  /** Manches à gagner pour un set. */
  legs: number;
  /** Sets à gagner pour la partie. */
  sets: number;
  /** Au set décisif, deux manches d'écart ; trois manches au-delà du compte, la dernière départage. */
  twoClearLegs?: boolean;
}

export interface Visit {
  player: number;
  /** Rang de la manche dans la partie, tous sets confondus. */
  leg: number;
  darts: Dart[];
  /** 0 si la volée est annulée. */
  score: number;
  bust: boolean;
  /** Fléchettes comptées : 3 pour une volée annulée. */
  used: number;
  /** Ce que la volée a fait gagner. La partie gagnée compte comme un set. */
  won: 'leg' | 'set' | null;
}

export interface LegWin {
  player: number;
  /** Reste au début de la volée gagnante. */
  finish: number;
  darts: number;
}

export interface GameState {
  remaining: number[];
  legs: number[];
  sets: number[];
  set: number;
  leg: number;
  turn: number;
  /** Fléchettes de la volée en cours. */
  volley: Dart[];
  visits: Visit[];
  wins: LegWin[];
  winner: number | null;
}

export const dartPoints = (dart: Dart): number => dart.m * dart.v;
export const isDouble = (dart: Dart): boolean => dart.m === 2 || dart.v === 50;
export const dartsTotal = (darts: readonly Dart[]): number =>
  darts.reduce((sum, dart) => sum + dartPoints(dart), 0);

export function dartLabel(dart: Dart): string {
  if (dart.v === 0) return 'Loupé';
  return `${{ 1: '', 2: 'D', 3: 'T' }[dart.m]}${dart.v}`;
}

/** Vrai si les manches du joueur suffisent pour gagner le set en cours. */
function winsSet(config: GameConfig, { legs, sets }: GameState, player: number): boolean {
  if (legs[player] < config.legs) return false;
  const decisive = legs.length > 1 && sets.every((won) => won === config.sets - 1);
  if (!config.twoClearLegs || !decisive) return true;
  const best = Math.max(...legs.filter((_, other) => other !== player));
  return legs[player] - best >= 2 || legs[player] >= config.legs + 3;
}

/** Recalcule toute la partie depuis ses fléchettes. Annuler, c'est retirer la dernière. */
export function replay(config: GameConfig, playerCount: number, darts: readonly Dart[]): GameState {
  const all = (value: number) => Array<number>(playerCount).fill(value);
  const state: GameState = {
    remaining: all(config.start),
    legs: all(0),
    sets: all(0),
    set: 0,
    leg: 0,
    turn: 0,
    volley: [],
    visits: [],
    wins: [],
    winner: null,
  };
  let visitStart = config.start;
  let legDarts = all(0);

  for (const dart of darts) {
    if (state.winner !== null) break;
    const player = state.turn;
    const after = state.remaining[player] - dartPoints(dart);
    const bust =
      after < 0 || (config.out === 'double' && (after === 1 || (after === 0 && !isDouble(dart))));
    const won = !bust && after === 0;

    state.volley.push(dart);
    state.remaining[player] = bust ? visitStart : after;
    if (!bust && !won && state.volley.length < 3) continue;

    const used = bust ? 3 : state.volley.length;
    const score = bust ? 0 : dartsTotal(state.volley);
    const leg = state.wins.length;
    const visit: Visit = { player, leg, darts: state.volley, score, bust, used, won: null };
    state.visits.push(visit);
    state.volley = [];
    legDarts[player] += used;

    if (won) {
      state.wins.push({ player, finish: visitStart, darts: legDarts[player] });
      state.legs[player]++;
      visit.won = 'leg';
      if (winsSet(config, state, player)) {
        visit.won = 'set';
        state.sets[player]++;
        if (state.sets[player] >= config.sets) {
          state.winner = player;
          break;
        }
        state.set++;
        state.leg = 0;
        state.legs = all(0);
      } else {
        state.leg++;
      }
      state.remaining = all(config.start);
      legDarts = all(0);
      state.turn = (state.set + state.leg) % playerCount;
    } else {
      state.turn = (player + 1) % playerCount;
    }
    visitStart = state.remaining[state.turn];
  }
  return state;
}

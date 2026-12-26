import { GameConfig } from './replay';

/** Tours du championnat du monde PDC, avec les sets à gagner. */
export const WORLD_CHAMPIONSHIP_ROUNDS = [
  { name: '1er tour', sets: 3 },
  { name: '2e tour', sets: 3 },
  { name: '3e tour', sets: 4 },
  { name: '4e tour', sets: 4 },
  { name: 'Quart de finale', sets: 5 },
  { name: 'Demi-finale', sets: 6 },
  { name: 'Finale', sets: 7 },
] as const;

/** 501, sortie double, 3 manches par set ; deux manches d'écart au set décisif dès le 2e tour. */
export function worldChampionshipConfig(round: number): GameConfig {
  return {
    start: 501,
    out: 'double',
    legs: 3,
    sets: WORLD_CHAMPIONSHIP_ROUNDS[round].sets,
    twoClearLegs: round > 0,
  };
}

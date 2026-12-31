import { dartsTotal, GameState } from './replay';

export interface PlayerSummary {
  sets: number;
  /** Manches gagnées dans toute la partie. */
  legs: number;
  /** Fléchettes comptées dans toute la partie : 3 pour une volée annulée. */
  darts: number;
  /** Moyenne par volée de trois fléchettes sur toute la partie, sans les volées annulées. */
  average: number | null;
  bestVisit: number;
  bestFinish: number | null;
}

/** Résumé d'un joueur, volée en cours comprise. */
export function summarize(state: GameState, player: number): PlayerSummary {
  const visits = state.visits.filter((visit) => visit.player === player);
  const volley = state.turn === player ? state.volley : [];
  const used = visits.reduce((sum, visit) => sum + visit.used, volley.length);
  const cancelled = visits.reduce((sum, visit) => sum + (visit.bust ? visit.used : 0), 0);
  const counted = used - cancelled;
  const points = visits.reduce((sum, visit) => sum + visit.score, dartsTotal(volley));
  const finishes = state.wins.filter((win) => win.player === player).map((win) => win.finish);
  return {
    sets: state.sets[player],
    legs: finishes.length,
    darts: used,
    average: counted ? (3 * points) / counted : null,
    bestVisit: Math.max(0, ...visits.map((visit) => visit.score)),
    bestFinish: finishes.length ? Math.max(...finishes) : null,
  };
}

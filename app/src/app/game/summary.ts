import { GameState } from './replay';

export interface PlayerSummary {
  /** Moyenne par volée de trois fléchettes, null sans fléchette. */
  average: number | null;
  bestVisit: number;
  bestFinish: number | null;
}

export function summarize(state: GameState, player: number): PlayerSummary {
  const visits = state.visits.filter((visit) => visit.player === player);
  const used = visits.reduce((sum, visit) => sum + visit.used, 0);
  const points = visits.reduce((sum, visit) => sum + visit.score, 0);
  const finishes = state.wins.filter((win) => win.player === player).map((win) => win.finish);
  return {
    average: used ? (3 * points) / used : null,
    bestVisit: Math.max(0, ...visits.map((visit) => visit.score)),
    bestFinish: finishes.length ? Math.max(...finishes) : null,
  };
}

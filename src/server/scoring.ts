import type { PlayerId, PlayerView, Standing } from '../shared/protocol.ts';
import type { RunState } from '../shared/simulation/run.ts';
import { FINISH_POINTS, PLACE_BONUSES } from '../shared/simulation/tuning.ts';

/** What a Run was worth to a Player. */
export interface RunResult {
  gained: number;
  /** Counts from 1. Missing if the Player didn't finish. */
  place?: number;
}

/** Scores a Run that has ended, for everyone who took part. */
export function scoreRun({ runners }: RunState): Map<PlayerId, RunResult> {
  const finishes = Object.values(runners).flatMap(({ outcome }) =>
    outcome?.type === 'finished' ? [outcome.step] : [],
  );
  return new Map(
    Object.entries(runners).map(([id, { outcome }]) => {
      if (outcome?.type !== 'finished') return [id, { gained: 0 }];
      const place = placeOf(outcome.step, finishes, (a, b) => a < b);
      return [id, { place, gained: FINISH_POINTS + (PLACE_BONUSES[place - 1] ?? 0) }];
    }),
  );
}

/** Ranks Players by their points, best first. Without any, a Player has 0. */
export function rank(players: readonly PlayerView[], points: ReadonlyMap<PlayerId, number>): Standing[] {
  const pointsOf = (player: PlayerView) => points.get(player.id) ?? 0;
  const all = players.map(pointsOf);
  return players
    .map((player) => ({
      player,
      points: pointsOf(player),
      rank: placeOf(pointsOf(player), all, (a, b) => a > b),
    }))
    .sort((a, b) => a.rank - b.rank);
}

/** One more than how many are better, so that equals share the better place. */
function placeOf(value: number, all: readonly number[], isBetter: (a: number, b: number) => boolean): number {
  return 1 + all.filter((other) => isBetter(other, value)).length;
}

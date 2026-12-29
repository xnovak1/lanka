import type { PlayerId, PlayerView, Standing } from '../shared/protocol.ts';
import type { RunState } from '../shared/simulation/run.ts';
import { FINISH_POINTS, PLACE_BONUSES, TRAP_KILL_POINTS } from '../shared/simulation/tuning.ts';

/** What a Run was worth to a Player. */
export interface RunResult {
  gained: number;
  /** How many other Players died to this Player's Traps, or to Combos that this Player owns a part of. */
  kills: number;
  /** Counts from 1. Missing if the Player didn't finish. */
  place?: number;
}

/** Scores a Run that has ended, for everyone who took part or whose Traps killed someone. */
export function scoreRun({ runners }: RunState): Map<PlayerId, RunResult> {
  const finishes = Object.values(runners).flatMap(({ outcome }) =>
    outcome?.type === 'finished' ? [outcome.step] : [],
  );
  // Everyone's share of every Trap Kill. That of a Player who died to something of their own is lost.
  const shares = Object.entries(runners).flatMap(([id, { outcome }]) => {
    const owners = outcome?.trapOwnerIds ?? [];
    return owners.filter((owner) => owner !== id).map((owner) => ({ owner, points: TRAP_KILL_POINTS / owners.length }));
  });
  return new Map(
    [...new Set([...Object.keys(runners), ...shares.map(({ owner }) => owner)])].map((id) => {
      const outcome = runners[id]?.outcome;
      const own = shares.filter(({ owner }) => owner === id);
      const kills = own.length;
      const gained = own.reduce((sum, { points }) => sum + points, 0);
      if (outcome?.type !== 'finished') return [id, { gained, kills }];
      const place = placeOf(outcome.step, finishes, (a, b) => a < b);
      return [id, { place, kills, gained: gained + FINISH_POINTS + (PLACE_BONUSES[place - 1] ?? 0) }];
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

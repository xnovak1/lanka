import type { PlayerId, Standing } from '../shared/protocol.ts';
import { isRunOver, type RunState } from '../shared/simulation/run.ts';

/** Who has rank 1, apart from those who joined too late to take part in any Run. */
export function firstOf(standings: readonly Standing[], tookPart: (id: PlayerId) => boolean): PlayerId[] {
  return standings.filter(({ player, rank }) => rank === 1 && tookPart(player.id)).map(({ player }) => player.id);
}

/** Whether nothing can change who wins any more. */
export function isSuddenDeathOver(state: RunState): boolean {
  const runners = Object.values(state.runners);
  return isRunOver(state) || runners.length === 1 || runners.some(({ outcome }) => outcome?.type === 'finished');
}

/** Puts everyone else with rank 1 behind the winners, but still before those with fewer points. */
export function rankWinnersFirst(standings: readonly Standing[], winners: readonly PlayerId[]): Standing[] {
  if (winners.length === 0) return [...standings];
  return standings
    .map((standing) =>
      standing.rank === 1 && !winners.includes(standing.player.id)
        ? { ...standing, rank: 1 + winners.length }
        : standing,
    )
    .sort((a, b) => a.rank - b.rank);
}

/** The first to finish. If nobody has, everyone who took part and is still in the Session. */
export function suddenDeathWinners({ runners }: RunState): PlayerId[] {
  const all = Object.entries(runners);
  const finished = all.filter(([, { outcome }]) => outcome?.type === 'finished');
  const first = Math.min(...finished.map(([, { outcome }]) => outcome!.step));
  const winners = finished.length > 0 ? finished.filter(([, { outcome }]) => outcome!.step === first) : all;
  return winners.map(([id]) => id);
}

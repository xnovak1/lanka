import type { PlayerId, RoundCount, Standing } from '../shared/protocol.ts';
import type { RunState } from '../shared/simulation/run.ts';
import { FINAL_SECONDS, SCORES_SECONDS } from '../shared/simulation/tuning.ts';
import { LobbyPhase } from './phases/LobbyPhase.ts';
import { ResultsPhase } from './phases/ResultsPhase.ts';
import { RunPhase } from './phases/RunPhase.ts';
import { rank, scoreRun } from './scoring.ts';
import type { Session } from './Session.ts';

/** Holds what lasts for a whole Match, and decides which phase follows which. */
export class Match {
  readonly #session: Session;
  readonly #rounds: RoundCount;
  readonly #points = new Map<PlayerId, number>();
  #round = 0;

  constructor(session: Session, rounds: RoundCount) {
    this.#session = session;
    this.#rounds = rounds;
  }

  startRound(): void {
    this.#round++;
    this.#startRun();
  }

  #startRun(): void {
    this.#session.enter(
      new RunPhase(this.#session, {
        playerIds: this.#session.players.map((player) => player.id),
        view: { name: 'run', round: this.#round, rounds: this.#rounds },
        ended: (state) => this.#showScores(state),
      }),
    );
  }

  #showScores(state: RunState): void {
    const results = scoreRun(state);
    for (const [id, { gained }] of results) this.#points.set(id, (this.#points.get(id) ?? 0) + gained);
    const scores = this.#standings().map((standing) => ({
      ...standing,
      ...(results.get(standing.player.id) ?? { gained: 0 }),
    }));
    this.#session.enter(
      new ResultsPhase(
        this.#session,
        { name: 'scores', round: this.#round, rounds: this.#rounds, scores },
        SCORES_SECONDS,
        () => (this.#round < this.#rounds ? this.startRound() : this.#showFinal()),
      ),
    );
  }

  #showFinal(): void {
    this.#session.enter(
      new ResultsPhase(this.#session, { name: 'final', standings: this.#standings() }, FINAL_SECONDS, () =>
        this.#session.enter(new LobbyPhase(this.#session, this.#rounds)),
      ),
    );
  }

  #standings(): Standing[] {
    return rank(
      this.#session.players.map((player) => player.view()),
      this.#points,
    );
  }
}

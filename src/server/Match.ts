import type { PlacedItem } from '../shared/items/Item.ts';
import type { PlayerId, RoundCount, RoundView, Standing } from '../shared/protocol.ts';
import type { RunState } from '../shared/simulation/run.ts';
import { FINAL_SECONDS, SCORES_SECONDS } from '../shared/simulation/tuning.ts';
import { BuildingPhase } from './phases/BuildingPhase.ts';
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
  /** Stay on the Map from Round to Round. */
  #items: readonly PlacedItem[] = [];
  #round = 0;

  constructor(session: Session, rounds: RoundCount) {
    this.#session = session;
    this.#rounds = rounds;
  }

  startRound(): void {
    this.#round++;
    this.#session.enter(
      new BuildingPhase(this.#session, {
        playerIds: this.#playerIds(),
        view: this.#view(),
        ended: (items) => {
          this.#items = items;
          this.#startRun();
        },
      }),
    );
  }

  #startRun(): void {
    this.#session.enter(
      new RunPhase(this.#session, {
        playerIds: this.#playerIds(),
        view: { name: 'run', ...this.#view() },
        ended: (state) => this.#showScores(state),
      }),
    );
  }

  #showScores(state: RunState): void {
    const results = scoreRun(state);
    for (const [id, { gained }] of results) this.#points.set(id, (this.#points.get(id) ?? 0) + gained);
    const scores = this.#standings().map((standing) => ({
      ...standing,
      ...(results.get(standing.player.id) ?? { gained: 0, kills: 0 }),
    }));
    this.#session.enter(
      new ResultsPhase(
        this.#session,
        { name: 'scores', ...this.#view(), scores },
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

  #playerIds(): PlayerId[] {
    return this.#session.players.map((player) => player.id);
  }

  #view(): RoundView {
    return { round: this.#round, rounds: this.#rounds, items: this.#items };
  }

  #standings(): Standing[] {
    return rank(
      this.#session.players.map((player) => player.view()),
      this.#points,
    );
  }
}

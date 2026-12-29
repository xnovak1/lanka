import type { PhaseView } from '../../shared/protocol.ts';
import type { Session } from '../Session.ts';
import type { Phase } from './Phase.ts';

/** Shows the same thing to everyone for a while, then moves on. */
export class ResultsPhase implements Phase {
  readonly #view: PhaseView;
  readonly #cancel: () => void;

  constructor(session: Session, view: PhaseView, seconds: number, moveOn: () => void) {
    this.#view = view;
    this.#cancel = session.options.clock.setTimeout(moveOn, seconds * 1000);
  }

  view(): PhaseView {
    return this.#view;
  }

  handle(): void {}

  stop(): void {
    this.#cancel();
  }
}

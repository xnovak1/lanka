import type { PhaseView } from '../../shared/protocol.ts';
import type { Phase } from './Phase.ts';

/** Placeholder: the Match has started, but there is nothing to play yet. */
export class RunPhase implements Phase {
  view(): PhaseView {
    return { name: 'run' };
  }

  handle(): void {}
}

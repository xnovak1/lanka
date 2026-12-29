import type { PhaseView } from '../../shared/protocol.ts';
import type { Player } from '../Player.ts';
import type { Session } from '../Session.ts';
import type { Phase, PhaseMessage } from './Phase.ts';
import { RunPhase } from './RunPhase.ts';

export class LobbyPhase implements Phase {
  readonly #session: Session;

  constructor(session: Session) {
    this.#session = session;
  }

  view(): PhaseView {
    return { name: 'lobby' };
  }

  handle(player: Player, message: PhaseMessage): void {
    if (message.type !== 'start') return;
    if (player.id !== this.#session.hostId) {
      player.send({ type: 'error', code: 'not-host' });
      return;
    }
    this.#session.enter(new RunPhase(this.#session));
  }
}

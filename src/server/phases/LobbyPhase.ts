import { DEFAULT_ROUNDS, type PhaseView, type RoundCount } from '../../shared/protocol.ts';
import { Match } from '../Match.ts';
import type { Player } from '../Player.ts';
import type { Session } from '../Session.ts';
import type { Phase, PhaseMessage } from './Phase.ts';

export class LobbyPhase implements Phase {
  readonly #session: Session;
  #rounds: RoundCount;

  constructor(session: Session, rounds: RoundCount = DEFAULT_ROUNDS) {
    this.#session = session;
    this.#rounds = rounds;
  }

  view(): PhaseView {
    return { name: 'lobby', rounds: this.#rounds };
  }

  handle(player: Player, message: PhaseMessage): void {
    if (message.type !== 'start' && message.type !== 'choose-rounds') return;
    if (player.id !== this.#session.hostId) {
      player.send({ type: 'error', code: 'not-host' });
      return;
    }
    if (message.type === 'start') {
      new Match(this.#session, this.#rounds).startRound();
    } else {
      this.#rounds = message.rounds;
      this.#session.broadcastSession();
    }
  }
}

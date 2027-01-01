import { MAP_IDS, type MapId } from '../../shared/maps/catalogue.ts';
import { DEFAULT_MAP, DEFAULT_ROUNDS, type MapChoice, type PhaseView, type RoundCount } from '../../shared/protocol.ts';
import { Match } from '../Match.ts';
import type { Player } from '../Player.ts';
import type { Session } from '../Session.ts';
import type { Phase, PhaseMessage } from './Phase.ts';

/** What the Host can change in the Lobby. It stays the same after a Match. */
export interface MatchSettings {
  readonly rounds: RoundCount;
  readonly map: MapChoice;
}

const DEFAULT_SETTINGS: MatchSettings = { rounds: DEFAULT_ROUNDS, map: DEFAULT_MAP };

const HOST_MESSAGES = ['start', 'choose-rounds', 'choose-map', 'choose-access'] as const;
type HostMessage = Extract<PhaseMessage, { type: (typeof HOST_MESSAGES)[number] }>;

function isForHost(message: PhaseMessage): message is HostMessage {
  return (HOST_MESSAGES as readonly string[]).includes(message.type);
}

export class LobbyPhase implements Phase {
  readonly #session: Session;
  #settings: MatchSettings;
  /** The Map of the Match before. */
  readonly #lastMap: MapId | undefined;

  constructor(session: Session, settings = DEFAULT_SETTINGS, lastMap?: MapId) {
    this.#session = session;
    this.#settings = settings;
    this.#lastMap = lastMap;
  }

  view(): PhaseView {
    return { name: 'lobby', ...this.#settings };
  }

  handle(player: Player, message: PhaseMessage): void {
    if (!isForHost(message)) return;
    if (player.id !== this.#session.hostId) {
      player.send({ type: 'error', code: 'not-host' });
      return;
    }
    if (message.type === 'start') {
      new Match(this.#session, this.#settings, this.#drawMap()).startRound();
      return;
    }
    if (message.type === 'choose-access') this.#session.isPublic = message.isPublic;
    else {
      const { type, ...change } = message;
      this.#settings = { ...this.#settings, ...change };
    }
    this.#session.broadcastSession();
  }

  /** The Map to play on. Chance never picks the same one twice in a row. */
  #drawMap(): MapId {
    const { map } = this.#settings;
    if (map !== 'random') return map;
    const others = MAP_IDS.filter((id) => id !== this.#lastMap);
    return others[Math.floor(this.#session.options.random() * others.length)]!;
  }
}

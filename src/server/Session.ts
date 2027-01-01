import { randomBytes } from 'node:crypto';
import {
  MAX_PLAYERS,
  type ErrorCode,
  type PlayerId,
  type PublicSessionView,
  type ServerMessage,
  type SessionView,
} from '../shared/protocol.ts';
import { isSameName } from '../shared/playerName.ts';
import type { GameOptions } from './GameOptions.ts';
import { LobbyPhase } from './phases/LobbyPhase.ts';
import type { Phase, PhaseMessage } from './phases/Phase.ts';
import { Player, type PlayerLink } from './Player.ts';
import { PLAYER_COLORS } from './playerColors.ts';

/** How long a Session waits for someone to come back once nobody is connected. */
const EMPTY_MINUTES = 3;

/** Hears what matters outside of a Session. */
export interface SessionListener {
  /** Something in `view()` has changed. */
  changed(session: Session): void;
  /** Nobody has been connected for a few minutes. */
  ended(session: Session): void;
}

/** The Players gathered under one code, and the phase they are in. */
export class Session {
  readonly code: string;
  readonly options: GameOptions;
  /** Whether anybody can find this Session in the list. Call `broadcastSession` after changing it. */
  isPublic: boolean;
  /** Everyone who has a place, in the order they joined. During a Match, some may be disconnected. */
  readonly players: Player[] = [];
  /** Who left last, without a place any more. They can return if there still is one. */
  #departed: Player[] = [];
  #hostId: PlayerId = '';
  #nextPlayerNumber = 1;
  #arrivals = 0;
  #phase: Phase = new LobbyPhase(this);
  readonly #listener: SessionListener;
  #hasEnded = false;
  #cancelEnd: (() => void) | undefined;
  /** What follows the current phase, while that waits for somebody to be there. */
  #next: (() => void) | undefined;

  constructor(code: string, options: GameOptions, listener: SessionListener, isPublic = false) {
    this.code = code;
    this.options = options;
    this.#listener = listener;
    this.isPublic = isPublic;
  }

  get hostId(): PlayerId {
    return this.#hostId;
  }

  /** Everyone who is connected. */
  get present(): Player[] {
    return this.players.filter((player) => player.isConnected);
  }

  /** Adds a Player and tells everyone, or returns why that isn't possible. */
  join(name: string, link: PlayerLink): Player | ErrorCode {
    // Not from the injected randomness, because nobody may be able to guess it.
    const token = randomBytes(16).toString('hex');
    const player = this.#addPlayer({ id: `p${this.#nextPlayerNumber}`, name, token });
    if (typeof player === 'string') return player;
    this.#nextPlayerNumber++;
    this.#arrive(player, link);
    return player;
  }

  /** Gives the Player with this token back to a new connection, or returns why that isn't possible. */
  rejoin(token: string, link: PlayerLink): Player | ErrorCode {
    const player = this.players.find((one) => one.token === token);
    const phase = this.#phase;
    if (player?.isConnected) {
      player.connect(link);
      this.#welcome(player);
    } else if (player) {
      this.#arrive(player, link);
    } else {
      const departed = this.#departed.find((one) => one.token === token);
      if (!departed) return 'token-unknown';
      const returned = this.#addPlayer(departed);
      if (typeof returned === 'string') return returned;
      this.#departed = this.#departed.filter((one) => one !== departed);
      this.#arrive(returned, link);
      return returned;
    }
    // If their return has begun a new phase, that already knows they are here.
    if (phase === this.#phase) phase.playerReturned?.(player);
    return player;
  }

  /** The Player's connection has ended. During a Match they keep their place. */
  leave(player: Player): void {
    if (this.#hasEnded) return;
    player.disconnect();
    if (this.#phase.view().name === 'lobby') this.releasePlaces();
    this.#hasGone(player);
  }

  /** The Player goes for good: somebody else can have their place, and only their Items stay. */
  giveUpPlace(player: Player): void {
    if (this.#hasEnded) return;
    player.disconnect();
    this.players.splice(this.players.indexOf(player), 1);
    this.#hasGone(player);
  }

  /** One Player asks for another to lose their place, which only the Host may do. */
  remove(id: PlayerId, by: Player): void {
    if (this.#hasEnded) return;
    if (by.id !== this.#hostId) {
      by.send({ type: 'error', code: 'not-host' });
      return;
    }
    // They may just have left.
    const player = this.players.find((one) => one.id === id);
    if (!player || player === by) return;
    player.remove();
    this.giveUpPlace(player);
  }

  #hasGone(player: Player): void {
    const { present } = this;
    if (present.length === 0) {
      this.#cancelEnd = this.options.clock.setTimeout(() => {
        this.end();
        this.#listener.ended(this);
      }, EMPTY_MINUTES * 60_000);
    } else if (player.id === this.#hostId) {
      this.#hostId = present.reduce((a, b) => (a.presentSince < b.presentSince ? a : b)).id;
    }
    this.broadcastSession();
    this.#phase.playerLeft?.(player);
  }

  /** Frees the places of those who are disconnected. */
  releasePlaces(): void {
    const away = this.players.filter((player) => !player.isConnected);
    for (const player of away) this.players.splice(this.players.indexOf(player), 1);
    this.#departed = [...this.#departed, ...away].slice(-MAX_PLAYERS);
  }

  /** Stops everything that is still going on. */
  end(): void {
    this.#hasEnded = true;
    this.#cancelEnd?.();
    this.#phase.stop?.();
  }

  handle(player: Player, message: PhaseMessage): void {
    if (!this.#hasEnded) this.#phase.handle(player, message);
  }

  /**
   * Ends the current phase, and calls `next` to enter the one after it. With nobody connected, that waits
   * until somebody is, so that a Match isn't lost while everyone is away.
   */
  moveOn(next: () => void): void {
    this.#phase.stop?.();
    if (this.present.length > 0) next();
    else this.#next = next;
  }

  enter(phase: Phase): void {
    this.#phase.stop?.();
    this.#phase = phase;
    this.broadcastSession();
    phase.begun?.();
  }

  broadcast(message: ServerMessage, except?: Player): void {
    for (const player of this.players) {
      if (player !== except) player.send(message);
    }
  }

  /** Call after any change to what `view()` returns. */
  broadcastSession(except?: Player): void {
    this.broadcast({ type: 'session', session: this.view() }, except);
    this.#listener.changed(this);
  }

  view(): SessionView {
    return {
      code: this.code,
      isPublic: this.isPublic,
      hostId: this.#hostId,
      players: this.players.map((player) => player.view()),
      phase: this.#phase.view(),
    };
  }

  /** How the list of public Sessions shows this one, if it belongs there: somebody is here, and there is room for more. */
  publicView(): PublicSessionView | undefined {
    const host = this.present.find(({ id }) => id === this.#hostId);
    if (!this.isPublic || !host || this.players.length >= MAX_PLAYERS) return undefined;
    const phase = this.#phase.view();
    return {
      code: this.code,
      hostName: host.name,
      players: this.players.length,
      map: phase.map,
      ...('round' in phase && { playing: { round: phase.round, rounds: phase.rounds } }),
    };
  }

  /** Finds a place for someone new, or for someone who left and gets their colour back if it is free. */
  #addPlayer(wanted: { id: PlayerId; name: string; token: string; color?: string }): Player | ErrorCode {
    if (this.players.length >= MAX_PLAYERS) return 'session-full';
    if (this.players.some((player) => isSameName(player.name, wanted.name))) return 'name-taken';

    const free = PLAYER_COLORS.filter((color) => this.players.every((player) => player.color !== color));
    const color = free.find((one) => one === wanted.color) ?? free[0]!;
    const player = new Player({ ...wanted, color });
    this.players.push(player);
    return player;
  }

  /** Someone with a place is connected now, and wasn't before. */
  #arrive(player: Player, link: PlayerLink): void {
    this.#cancelEnd?.();
    this.#cancelEnd = undefined;
    player.connect(link);
    player.presentSince = ++this.#arrivals;
    const host = this.players.find((one) => one.id === this.#hostId);
    if (!host?.isConnected) this.#hostId = player.id;
    this.#welcome(player);
    this.broadcastSession(player);
    const next = this.#next;
    this.#next = undefined;
    next?.();
  }

  #welcome(player: Player): void {
    player.send({ type: 'joined', playerId: player.id, token: player.token, session: this.view() });
  }
}

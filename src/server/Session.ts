import {
  MAX_PLAYERS,
  type ErrorCode,
  type PlayerId,
  type ServerMessage,
  type SessionView,
} from '../shared/protocol.ts';
import type { GameOptions } from './GameOptions.ts';
import { LobbyPhase } from './phases/LobbyPhase.ts';
import type { Phase, PhaseMessage } from './phases/Phase.ts';
import { Player } from './Player.ts';
import { PLAYER_COLORS } from './playerColors.ts';
import { isSameName } from './playerName.ts';

/** The Players gathered under one code, and the phase they are in. */
export class Session {
  readonly code: string;
  readonly options: GameOptions;
  /** In the order they joined. */
  readonly players: Player[] = [];
  #hostId: PlayerId = '';
  #nextPlayerNumber = 1;
  #phase: Phase = new LobbyPhase(this);

  constructor(code: string, options: GameOptions) {
    this.code = code;
    this.options = options;
  }

  get hostId(): PlayerId {
    return this.#hostId;
  }

  /** Adds a Player and tells everyone, or returns why that isn't possible. */
  join(name: string, send: (message: ServerMessage) => void): Player | ErrorCode {
    if (this.players.length >= MAX_PLAYERS) return 'session-full';
    if (this.players.some((player) => isSameName(player.name, name))) return 'name-taken';

    const color = PLAYER_COLORS.find((c) => this.players.every((player) => player.color !== c))!;
    const player = new Player({ id: `p${this.#nextPlayerNumber++}`, name, color }, send);
    this.players.push(player);
    if (this.players.length === 1) this.#hostId = player.id;

    player.send({ type: 'joined', playerId: player.id, session: this.view() });
    this.broadcastSession(player);
    return player;
  }

  leave(player: Player): void {
    this.players.splice(this.players.indexOf(player), 1);
    const longestPresent = this.players[0];
    if (!longestPresent) {
      this.#phase.stop?.();
      return;
    }
    this.#phase.playerLeft?.(player);
    if (player.id === this.#hostId) this.#hostId = longestPresent.id;
    this.broadcastSession();
  }

  handle(player: Player, message: PhaseMessage): void {
    this.#phase.handle(player, message);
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
  }

  view(): SessionView {
    return {
      code: this.code,
      hostId: this.#hostId,
      players: this.players.map((player) => player.view()),
      phase: this.#phase.view(),
    };
  }
}

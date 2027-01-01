import type { PlayerId, PlayerView, ServerMessage } from '../shared/protocol.ts';

/** The way to reach a Player's browser. */
export interface PlayerLink {
  send(message: ServerMessage): void;
  /** Another link to the same Player is used from now on. */
  replaced(): void;
  /** The Host has removed the Player. */
  removed(): void;
}

/** Someone's place in a Session, which they keep for a while when their connection ends. */
export class Player {
  readonly id: PlayerId;
  readonly name: string;
  readonly color: string;
  /** A secret that proves to be this Player. Only ever send it to themselves, and never log it. */
  readonly token: string;
  /** Orders the Players by when they last arrived. */
  presentSince = 0;
  #link: PlayerLink | undefined;

  constructor({ id, name, color, token }: { id: PlayerId; name: string; color: string; token: string }) {
    this.id = id;
    this.name = name;
    this.color = color;
    this.token = token;
  }

  get isConnected(): boolean {
    return this.#link !== undefined;
  }

  /** Uses this link from now on, instead of the one before. */
  connect(link: PlayerLink): void {
    const before = this.#link;
    this.#link = link;
    before?.replaced();
  }

  disconnect(): void {
    this.#link = undefined;
  }

  /** Disconnects, and lets their browser know that it was the Host's wish. */
  remove(): void {
    const before = this.#link;
    this.#link = undefined;
    before?.removed();
  }

  send(message: ServerMessage): void {
    this.#link?.send(message);
  }

  /** What everyone may know. */
  view(): PlayerView {
    return { id: this.id, name: this.name, color: this.color, ...(!this.isConnected && { away: true as const }) };
  }
}

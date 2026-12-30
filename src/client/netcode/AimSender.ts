import type { Aim } from '../../shared/protocol.ts';

/** Looks immediate to the others, and stays far below what the server allows. */
const INTERVAL_MS = 50;

/** Tells the server where the Player holds their Item, whenever that has changed, but not too often. */
export class AimSender {
  readonly #send: (aim: Aim | undefined) => void;
  /** The server starts out with none too. */
  #sent: string | undefined;
  #sentAt = -Infinity;

  constructor(send: (aim: Aim | undefined) => void) {
    this.#send = send;
  }

  /** Call in every frame, so that the last change is sent once there has been enough time. */
  update(aim: Aim | undefined, now: number): void {
    const wanted = aim && JSON.stringify(aim);
    if (wanted === this.#sent || now - this.#sentAt < INTERVAL_MS) return;
    this.#sent = wanted;
    this.#sentAt = now;
    this.#send(aim);
  }
}

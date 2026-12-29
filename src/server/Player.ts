import type { PlayerId, PlayerView, ServerMessage } from '../shared/protocol.ts';

export class Player {
  readonly id: PlayerId;
  readonly name: string;
  readonly color: string;
  readonly send: (message: ServerMessage) => void;

  constructor(
    { id, name, color }: PlayerView,
    send: (message: ServerMessage) => void,
  ) {
    this.id = id;
    this.name = name;
    this.color = color;
    this.send = send;
  }

  view(): PlayerView {
    return { id: this.id, name: this.name, color: this.color };
  }
}

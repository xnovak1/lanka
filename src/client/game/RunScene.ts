import Phaser from 'phaser';
import type { SessionView } from '../../shared/protocol.ts';

/** Placeholder for the Run: shows that the Match has started, and who is in it. */
export class RunScene extends Phaser.Scene {
  #session: SessionView;
  #players: Phaser.GameObjects.Container | undefined;

  constructor(session: SessionView) {
    super('Run');
    this.#session = session;
  }

  create(): void {
    const { width, height } = this.scale;
    this.add
      .text(width / 2, height / 3, 'The Match has started', {
        fontFamily: '"Trebuchet MS", sans-serif',
        fontSize: 64,
        fontStyle: 'bold',
        color: '#232946',
      })
      .setOrigin(0.5);
    this.#players = this.add.container(width / 2, height / 2);
    this.show(this.#session);
  }

  show(session: SessionView): void {
    this.#session = session;
    if (!this.#players) return;
    this.#players.removeAll(true);
    const spacing = 145;
    session.players.forEach((player, index) => {
      const x = (index - (session.players.length - 1) / 2) * spacing;
      const color = Phaser.Display.Color.HexStringToColor(player.color).color;
      this.#players!.add([
        this.add.rectangle(x, 60, 48, 48, color).setStrokeStyle(4, 0x232946).setRounded(12),
        this.add
          .text(x, 10, player.name, {
            fontFamily: '"Trebuchet MS", sans-serif',
            fontSize: 18,
            color: '#232946',
          })
          .setOrigin(0.5),
      ]);
    });
  }
}

import Phaser from 'phaser';
import type { PlayerView } from '../../shared/protocol.ts';
import type { Body } from '../../shared/simulation/movement.ts';
import { BODY_HEIGHT, BODY_WIDTH } from '../../shared/simulation/tuning.ts';
import { CELL_SIZE, INK } from './cells.ts';

const WIDTH = BODY_WIDTH * CELL_SIZE;
const HEIGHT = BODY_HEIGHT * CELL_SIZE;
const FOOT_HEIGHT = 7;
/** Slower than this, in cells per second, a Player keeps looking the same way. */
const TURNING_SPEED = 0.5;
/** Pixels walked per step of the feet. */
const STRIDE = 14;

/** One Player as drawn on the Map, with their name above. */
export class Character {
  readonly #figure: Phaser.GameObjects.Container;
  readonly #feet: readonly Phaser.GameObjects.Rectangle[];
  readonly #tag: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, player: PlayerView, isLocal: boolean) {
    const color = Phaser.Display.Color.HexStringToColor(player.color).color;
    const bodyHeight = HEIGHT - FOOT_HEIGHT;
    this.#feet = [-6, 6].map((x) => scene.add.rectangle(x, -FOOT_HEIGHT / 2, 9, FOOT_HEIGHT, INK));
    // The outline is drawn half outside, so the body is smaller to fill just the space it collides with.
    const body = scene.add
      .rectangle(0, -FOOT_HEIGHT - bodyHeight / 2, WIDTH - 3, bodyHeight - 3, color)
      .setRounded(9)
      .setStrokeStyle(3, INK);
    const eyes = [1, 9].flatMap((x) => [
      scene.add.ellipse(x, -HEIGHT + 14, 8, 11, 0xffffff),
      scene.add.circle(x + 1.5, -HEIGHT + 15, 2.5, INK),
    ]);
    // Everyone else is behind the Player at this screen.
    this.#figure = scene.add.container(0, 0, [...this.#feet, body, ...eyes]).setDepth(isLocal ? 2 : 1);
    this.#tag = scene.add
      .text(0, 0, player.name, {
        fontFamily: '"Trebuchet MS", sans-serif',
        fontSize: 18,
        fontStyle: 'bold',
        color: '#232946',
        stroke: '#fffdf6',
        strokeThickness: 5,
        resolution: 2,
      })
      .setOrigin(0.5, 1)
      .setDepth(isLocal ? 4 : 3);
  }

  show(body: Body): void {
    const [x, y] = [body.x * CELL_SIZE, body.y * CELL_SIZE];
    this.#figure.setPosition(x, y);
    if (Math.abs(body.vx) > TURNING_SPEED) this.#figure.setScale(Math.sign(body.vx), 1);
    const isWalking = body.grounded && Math.abs(body.vx) > TURNING_SPEED;
    this.#feet.forEach((foot, index) => {
      const lift = isWalking ? Math.max(0, Math.sin(x / STRIDE + index * Math.PI)) * 5 : 0;
      foot.setY(-FOOT_HEIGHT / 2 - lift);
    });
    this.#tag.setPosition(x, y - HEIGHT - 4);
  }

  destroy(): void {
    this.#figure.destroy();
    this.#tag.destroy();
  }
}

import Phaser from 'phaser';
import type { PlayerView } from '../../shared/protocol.ts';
import { bodyBox, type Body } from '../../shared/simulation/movement.ts';
import { BODY_WIDTH, WALL_SLIDE_SPEED } from '../../shared/simulation/tuning.ts';
import { CELL_SIZE, INK } from './cells.ts';

const WIDTH = BODY_WIDTH * CELL_SIZE;
const FOOT_HEIGHT = 7;
/** Slower than this, in cells per second, a Player keeps looking the same way. */
const TURNING_SPEED = 0.5;
/** Pixels walked per step of the feet. */
const STRIDE = 14;
/** Falling faster than this, in cells per second, a crouched Player leaves streaks. */
const STREAK_SPEED = 12;
/** Pixels a puff of dust rises before it is gone. */
const DUST_RISE = 26;
const DUST_COLOR = 0xfffdf6;

/** One Player as drawn on the Map, with their name above. */
export class Character {
  readonly #figure: Phaser.GameObjects.Container;
  readonly #feet: readonly Phaser.GameObjects.Rectangle[];
  readonly #body: Phaser.GameObjects.Rectangle;
  readonly #eyes: Phaser.GameObjects.Container;
  /** Rises from the feet while sliding down a wall. */
  readonly #dust: readonly Phaser.GameObjects.Arc[];
  /** Trail beside a Player who crouches in mid-air. */
  readonly #streaks: readonly Phaser.GameObjects.Rectangle[];
  readonly #tag: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, player: PlayerView, isLocal: boolean) {
    const color = Phaser.Display.Color.HexStringToColor(player.color).color;
    this.#feet = [-6, 6].map((x) => scene.add.rectangle(x, -FOOT_HEIGHT / 2, 9, FOOT_HEIGHT, INK));
    this.#body = scene.add.rectangle(0, 0, WIDTH, WIDTH, color).setRounded(9).setStrokeStyle(3, INK);
    const eyes = [1, 9].flatMap((x) => [
      scene.add.ellipse(x, 0, 8, 11, 0xffffff),
      scene.add.circle(x + 1.5, 1, 2.5, INK),
    ]);
    this.#eyes = scene.add.container(0, 0, eyes);
    this.#dust = [0, 1, 2].map(() => scene.add.circle(0, 0, 4, DUST_COLOR).setStrokeStyle(2, INK));
    this.#streaks = [-1, 1].map((side) =>
      scene.add.rectangle(side * (WIDTH / 2 + 5), -12, 4, 34, color).setOrigin(0.5, 1),
    );
    // Everyone else is behind the Player at this screen.
    const parts = [...this.#streaks, ...this.#feet, this.#body, this.#eyes, ...this.#dust];
    this.#figure = scene.add.container(0, 0, parts).setDepth(isLocal ? 2 : 1);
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
    // On a wall, a Player looks away from it, where a jump would lead.
    if (body.slidingOn !== 0) this.#figure.setScale(-body.slidingOn, 1);
    else if (Math.abs(body.vx) > TURNING_SPEED) this.#figure.setScale(Math.sign(body.vx), 1);

    const height = bodyBox(body).height * CELL_SIZE;
    // The outline is drawn half outside, so the body is smaller to fill just the space it collides with.
    // On a wall, the feet are beside it instead of below it.
    const besideFeet = body.slidingOn === 0 ? 0 : FOOT_HEIGHT - 2;
    const belowFeet = FOOT_HEIGHT - besideFeet;
    this.#body
      .setSize(WIDTH - besideFeet - 3, height - belowFeet - 3)
      .setPosition(besideFeet / 2, -(height + belowFeet) / 2);
    this.#eyes.setY(-height + (body.crouched ? 11 : 14));
    this.#showFeet(body, x);
    this.#showDust(body, y);
    const isDiving = body.crouched && !body.grounded && body.vy > STREAK_SPEED;
    for (const streak of this.#streaks) streak.setVisible(isDiving);
    this.#tag.setPosition(x, y - height - 4);
  }

  /** Feet walk on the ground, trail behind in mid-air, and push against a wall. */
  #showFeet(body: Body, x: number): void {
    const isWalking = body.grounded && Math.abs(body.vx) > TURNING_SPEED;
    this.#feet.forEach((foot, index) => {
      const side = index * 2 - 1;
      if (body.slidingOn !== 0) {
        foot.setSize(FOOT_HEIGHT, 9).setPosition(-(WIDTH - FOOT_HEIGHT) / 2, -5 - index * 11);
        return;
      }
      const lift = isWalking ? Math.max(0, Math.sin(x / STRIDE + index * Math.PI)) * 5 : 0;
      const trail = body.grounded ? 0 : Math.min(4, Math.abs(body.vx));
      foot.setSize(9, FOOT_HEIGHT).setPosition(side * 6 - trail, -FOOT_HEIGHT / 2 - lift);
    });
  }

  #showDust(body: Body, y: number): void {
    this.#dust.forEach((puff, index) => {
      // Follows the way down the wall, so that it needs no clock.
      const age = (((y * 1.5) / DUST_RISE + index / this.#dust.length) % 1 + 1) % 1;
      puff
        .setVisible(body.slidingOn !== 0 && body.vy >= WALL_SLIDE_SPEED / 2)
        .setPosition(-WIDTH / 2 + 2 + age * 6, -age * DUST_RISE)
        .setScale(1.1 - age * 0.8);
    });
  }

  destroy(): void {
    this.#figure.destroy();
    this.#tag.destroy();
  }
}

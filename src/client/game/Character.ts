import type Phaser from 'phaser';
import type { PlayerView } from '../../shared/protocol.ts';
import { bodyBox, type Body } from '../../shared/simulation/movement.ts';
import { WALL_SLIDE_SPEED } from '../../shared/simulation/tuning.ts';
import { CELL_SIZE, PIXEL } from './cells.ts';
import { snap, texture } from './pixels/Art.ts';
import { HERO, HERO_MARGIN, heroPicture, type Pose } from './pixels/hero.ts';
import { P } from './pixels/palette.ts';

/** Slower than this, in cells per second, a Player keeps looking the same way. */
const TURNING_SPEED = 0.5;
/** Map pixels walked per frame. */
const STRIDE = 16;
const WALK: readonly Pose[] = ['stepA', 'pass', 'stepB', 'pass'];
/** Falling faster than this, in cells per second, a crouched Player leaves streaks. */
const STREAK_SPEED = 12;
/** Map pixels a puff of dust rises before it is gone. */
const DUST_RISE = 26;
const DUST_SIZES = [4, 3, 2];

/** One Player as drawn on the Map, with an arrow above the one at this screen. */
export class Character {
  readonly #scene: Phaser.Scene;
  readonly #color: string;
  readonly #isLocal: boolean;
  readonly #figure: Phaser.GameObjects.Container;
  readonly #hero: Phaser.GameObjects.Image;
  /** Rises from the feet while sliding down a wall. */
  readonly #dust: readonly Phaser.GameObjects.Image[];
  /** Trail above a Player who crouches in mid-air. */
  readonly #streaks: Phaser.GameObjects.Image;
  readonly #arrow: Phaser.GameObjects.Image | undefined;

  constructor(scene: Phaser.Scene, player: PlayerView, isLocal: boolean) {
    this.#scene = scene;
    this.#color = player.color;
    this.#isLocal = isLocal;
    // Its corner is placed so that the feet are at (0, 0).
    const [left, top] = [-(HERO.width / 2 + HERO_MARGIN) * PIXEL, -(HERO.height + HERO_MARGIN) * PIXEL];
    this.#hero = scene.add.image(left, top, this.#pose('stand', 0)).setOrigin(0).setScale(PIXEL);
    this.#dust = DUST_SIZES.map((size) => scene.add.image(0, 0, dustPicture(scene, size)).setOrigin(0).setScale(PIXEL));
    this.#streaks = scene.add
      .image((-HERO.width / 2) * PIXEL, -10, streakPicture(scene, player.color))
      .setOrigin(0, 1)
      .setScale(PIXEL);
    // Everyone else is behind the Player at this screen.
    this.#figure = scene.add.container(0, 0, [this.#streaks, this.#hero, ...this.#dust]).setDepth(isLocal ? 2 : 1);
    if (isLocal) this.#arrow = scene.add.image(0, 0, arrowPicture(scene)).setOrigin(0, 1).setScale(PIXEL).setDepth(4);
  }

  show(body: Body): void {
    const [x, y] = [body.x * CELL_SIZE, body.y * CELL_SIZE];
    // An odd number of pixels wide, so the middle is half a pixel off the grid.
    const middle = (Math.round(x / PIXEL - HERO.width / 2) + HERO.width / 2) * PIXEL;
    this.#figure.setPosition(middle, Math.round(y / PIXEL) * PIXEL);
    // On a wall, a Player looks away from it, where a jump would lead.
    if (body.slidingOn !== 0) this.#figure.setScale(-body.slidingOn, 1);
    else if (Math.abs(body.vx) > TURNING_SPEED) this.#figure.setScale(Math.sign(body.vx), 1);

    const stride = Math.floor(Math.abs(x) / STRIDE);
    const isMoving = Math.abs(body.vx) > TURNING_SPEED || !body.grounded;
    const flutter = isMoving ? Math.floor((Math.abs(x) + Math.abs(y)) / STRIDE) % 2 : 0;
    this.#hero.setTexture(this.#pose(poseOf(body, stride), flutter as 0 | 1));
    this.#showDust(body, y);
    this.#streaks.setVisible(body.crouched && !body.grounded && body.vy > STREAK_SPEED);
    const height = bodyBox(body).height * CELL_SIZE;
    this.#arrow?.setPosition(snap(x - 3.5 * PIXEL), snap(y - height - 4 + PIXEL));
  }

  #pose(pose: Pose, flutter: 0 | 1): string {
    return heroPicture(this.#scene, this.#color, pose, flutter, this.#isLocal);
  }

  #showDust(body: Body, y: number): void {
    const isSliding = body.slidingOn !== 0 && body.vy >= WALL_SLIDE_SPEED / 2;
    this.#dust.forEach((puff, index) => {
      puff.setVisible(isSliding);
      if (!isSliding) return;
      // Follows the way down the wall, so that it needs no clock.
      const age = ((((y * 1.5) / DUST_RISE + index / this.#dust.length) % 1) + 1) % 1;
      const [left, up] = [Math.round(age * 3) - 1, Math.round((age * DUST_RISE) / PIXEL)];
      puff
        .setTexture(dustPicture(this.#scene, DUST_SIZES[Math.floor(age * DUST_SIZES.length)]!))
        .setPosition((left - HERO.width / 2) * PIXEL, -up * PIXEL);
    });
  }

  destroy(): void {
    this.#figure.destroy();
    this.#arrow?.destroy();
  }
}

function poseOf(body: Body, stride: number): Pose {
  if (body.slidingOn !== 0) return 'slide';
  const isWalking = Math.abs(body.vx) > TURNING_SPEED;
  if (body.crouched) {
    if (!body.grounded) return 'dive';
    return isWalking && stride % 2 === 1 ? 'crouchB' : 'crouchA';
  }
  if (!body.grounded) return body.vy < 0 ? 'jump' : 'fall';
  return isWalking ? WALK[stride % WALK.length]! : 'stand';
}

function arrowPicture(scene: Phaser.Scene): string {
  return texture(scene, 'own-arrow', 7, 5, (art) => {
    art.rows(['GGGGG', '.GGG.', '..G..'], { G: P.gold }, 1, 1);
    art.outline(P.ink);
  });
}

function dustPicture(scene: Phaser.Scene, size: number): string {
  return texture(scene, `dust-${size}`, size + 2, size + 2, (art) => {
    art.rect(1, 1, size, size, P.cream);
    art.rect(1, size, size, 1, 0xd9b08a);
    art.outline(P.ink);
  });
}

/** Broken lines in the colour of the Player. */
function streakPicture(scene: Phaser.Scene, hex: string): string {
  const color = Number.parseInt(hex.slice(1), 16);
  return texture(scene, `streaks-${hex}`, HERO.width, 30, (art) => {
    for (const [x, top, bottom] of [[0, 8, 26], [3, 2, 12], [6, 0, 14], [9, 3, 11], [12, 6, 24]] as const) {
      for (let y = top; y < bottom; y++) if (y > top + 5 || y % 2 === 0) art.dot(x, y, y > bottom - 5 ? P.cream : color);
    }
  });
}

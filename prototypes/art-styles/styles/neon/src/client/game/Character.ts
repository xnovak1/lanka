import Phaser from 'phaser';
import type { PlayerView } from '../../shared/protocol.ts';
import { bodyBox, type Body } from '../../shared/simulation/movement.ts';
import { BODY_WIDTH, WALL_SLIDE_SPEED } from '../../shared/simulation/tuning.ts';
import { CELL_SIZE, INK } from './cells.ts';
import { NameTag } from './NameTag.ts';
import { bake, halo, mix, shard } from './neon.ts';

const WIDTH = BODY_WIDTH * CELL_SIZE;
const FOOT_HEIGHT = 7;
/** Slower than this, in cells per second, a Player keeps looking the same way. */
const TURNING_SPEED = 0.5;
/** Pixels walked per step of the feet. */
const STRIDE = 14;
/** Falling faster than this, in cells per second, a crouched Player leaves streaks. */
const STREAK_SPEED = 12;
/** Pixels a spark rises before it is gone. */
const SPARK_RISE = 26;
const GLASS_EDGE = 3;

/** One Player as drawn on the Map: a bulb on two prongs, lit in their colour, with their name above. */
export class Character {
  readonly #figure: Phaser.GameObjects.Container;
  readonly #halo: Phaser.GameObjects.Image;
  readonly #feet: readonly Phaser.GameObjects.Rectangle[];
  readonly #socket: Phaser.GameObjects.Rectangle;
  readonly #body: Phaser.GameObjects.Rectangle;
  readonly #shine: Phaser.GameObjects.Rectangle;
  readonly #eyes: Phaser.GameObjects.Container;
  /** Fly from the feet while sliding down a wall. */
  readonly #sparks: readonly Phaser.GameObjects.Image[];
  /** Light left behind above a Player who crouches in mid-air. */
  readonly #streaks: readonly Phaser.GameObjects.Image[];
  readonly tag: NameTag;

  constructor(scene: Phaser.Scene, player: PlayerView, isLocal: boolean) {
    const color = Phaser.Display.Color.HexStringToColor(player.color).color;
    const { ADD } = Phaser.BlendModes;
    this.#halo = scene.add.image(0, 0, halo(scene)).setTint(mix(color, 0xffffff, 0.15)).setBlendMode(ADD);
    // Behind everyone, so that nobody's light changes the colour of somebody else.
    this.#halo.setAlpha(isLocal ? 0.85 : 0.6).setDepth(0.9);
    this.#feet = [-6, 6].map((x) => scene.add.rectangle(x, -FOOT_HEIGHT / 2, 5, FOOT_HEIGHT, 0xdfeaf0).setRounded(1.5));
    this.#socket = scene.add.rectangle(0, 0, WIDTH - 9, 5, 0x8fa5b1).setRounded(1.5);
    // The rim is nearly white for the Player at this screen, so that they find themselves in a crowd.
    this.#body = scene.add
      .rectangle(0, 0, WIDTH, WIDTH, color)
      .setRounded(10)
      .setStrokeStyle(GLASS_EDGE, mix(color, 0xffffff, isLocal ? 0.88 : 0.5));
    this.#shine = scene.add.rectangle(-7, 0, 3, 12, 0xffffff, 0.6).setRounded(1.5);
    const eyes = [1, 9].flatMap((x) => [
      scene.add.ellipse(x, 0, 8, 11, 0xffffff),
      scene.add.ellipse(x + 1.6, 0.5, 3.6, 6, INK),
    ]);
    this.#eyes = scene.add.container(0, 0, eyes);
    this.#sparks = [0, 1, 2].map(() => scene.add.image(0, 0, shard(scene)).setTint(0xffe9a0).setBlendMode(ADD));
    const trail = bake(
      scene,
      'neon-trail',
      6,
      46,
      (ctx) => {
        const fill = ctx.createLinearGradient(0, 0, 0, 46);
        fill.addColorStop(0, 'rgb(255 255 255 / 0)');
        fill.addColorStop(1, 'rgb(255 255 255 / 1)');
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.roundRect(0, 0, 6, 46, 3);
        ctx.fill();
      },
      { pad: 0, resolution: 1 },
    );
    this.#streaks = [-9, 0, 9].map((x) =>
      scene.add
        .image(x, -20, trail)
        .setOrigin(0.5, 1)
        .setTint(mix(color, 0xffffff, 0.3))
        .setScale(0.8, x === 0 ? 1.5 : 1.1)
        .setBlendMode(ADD),
    );
    // Everyone else is behind the Player at this screen.
    const parts = [
      ...this.#streaks,
      ...this.#feet,
      this.#socket,
      this.#body,
      this.#shine,
      this.#eyes,
      ...this.#sparks,
    ];
    this.#figure = scene.add.container(0, 0, parts).setDepth(isLocal ? 2 : 1);
    this.tag = new NameTag(scene, player, isLocal);
  }

  show(body: Body): void {
    const [x, y] = [body.x * CELL_SIZE, body.y * CELL_SIZE];
    this.#figure.setPosition(x, y);
    // On a wall, a Player looks away from it, where a jump would lead.
    if (body.slidingOn !== 0) this.#figure.setScale(-body.slidingOn, 1);
    else if (Math.abs(body.vx) > TURNING_SPEED) this.#figure.setScale(Math.sign(body.vx), 1);

    const height = bodyBox(body).height * CELL_SIZE;
    // The rim is drawn half outside, so the body is smaller to fill just the space it collides with.
    // On a wall, the feet are beside it instead of below it.
    const besideFeet = body.slidingOn === 0 ? 0 : FOOT_HEIGHT - 2;
    const belowFeet = FOOT_HEIGHT - besideFeet;
    const [middle, bulb] = [-(height + belowFeet) / 2, height - belowFeet - GLASS_EDGE];
    this.#body.setSize(WIDTH - besideFeet - GLASS_EDGE, bulb).setPosition(besideFeet / 2, middle);
    this.#halo.setPosition(x, y - height / 2).setScale(0.62, (height + 38) / 128);
    this.#socket.setVisible(besideFeet === 0).setPosition(0, -belowFeet + 1.5);
    this.#shine.setPosition(besideFeet - 7.5, middle + 2).setScale(1, body.crouched ? 0.5 : 1.3);
    this.#eyes.setY(-height + (body.crouched ? 11 : 14));
    this.#showFeet(body, x);
    this.#showSparks(body, y);
    const isDiving = body.crouched && !body.grounded && body.vy > STREAK_SPEED;
    for (const streak of this.#streaks) streak.setVisible(isDiving);
    this.tag.setAnchor(x, y - height - 5);
  }

  /** Feet walk on the ground, trail behind in mid-air, and push against a wall. */
  #showFeet(body: Body, x: number): void {
    const isWalking = body.grounded && Math.abs(body.vx) > TURNING_SPEED;
    this.#feet.forEach((foot, index) => {
      const side = index * 2 - 1;
      if (body.slidingOn !== 0) {
        foot.setSize(FOOT_HEIGHT, 5).setPosition(-(WIDTH - FOOT_HEIGHT) / 2, -7 - index * 11);
        return;
      }
      const lift = isWalking ? Math.max(0, Math.sin(x / STRIDE + index * Math.PI)) * 5 : 0;
      const trail = body.grounded ? 0 : Math.min(4, Math.abs(body.vx));
      foot.setSize(5, FOOT_HEIGHT).setPosition(side * 6 - trail, -FOOT_HEIGHT / 2 - lift);
    });
  }

  #showSparks(body: Body, y: number): void {
    this.#sparks.forEach((spark, index) => {
      // Follows the way down the wall, so that it needs no clock.
      const age = (((y * 1.5) / SPARK_RISE + index / this.#sparks.length) % 1 + 1) % 1;
      spark
        .setVisible(body.slidingOn !== 0 && body.vy >= WALL_SLIDE_SPEED / 2)
        .setPosition(-WIDTH / 2 + 2 + age * 7, -age * SPARK_RISE)
        .setAngle(-80 + index * 25)
        .setScale(0.42 * (1.2 - age));
    });
  }

  destroy(): void {
    this.#halo.destroy();
    this.#figure.destroy();
    this.tag.destroy();
  }
}

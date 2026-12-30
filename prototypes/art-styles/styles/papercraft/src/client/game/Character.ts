import Phaser from 'phaser';
import type { PlayerView } from '../../shared/protocol.ts';
import { bodyBox, type Body } from '../../shared/simulation/movement.ts';
import { BODY_HEIGHT, BODY_WIDTH, CROUCHED_HEIGHT, WALL_SLIDE_SPEED } from '../../shared/simulation/tuning.ts';
import { CELL_SIZE } from './cells.ts';
import { NameTag } from './NameTag.ts';
import { bake, CREAM, CutOut, disc, handCut, image, line, paper, pin, rounded, type Point } from './paper.ts';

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
/** Beside the feet on a wall, the body is narrower. */
const WALL_FEET = FOOT_HEIGHT - 2;

type Pose = 'standing' | 'crouched' | 'onWall';

const BODIES: Record<Pose, { width: number; height: number }> = {
  standing: { width: WIDTH, height: BODY_HEIGHT * CELL_SIZE - FOOT_HEIGHT + 1 },
  crouched: { width: WIDTH, height: CROUCHED_HEIGHT * CELL_SIZE - FOOT_HEIGHT + 1 },
  onWall: { width: WIDTH - WALL_FEET, height: BODY_HEIGHT * CELL_SIZE - 2 },
};

/** One Player as a paper puppet with moving parts, with their name above. */
export class Character {
  readonly #figure: Phaser.GameObjects.Container;
  readonly #feet: readonly CutOut[];
  readonly #body: CutOut;
  readonly #bodies: Record<Pose, string>;
  readonly #arm: Phaser.GameObjects.Image;
  readonly #eyes: Phaser.GameObjects.Image;
  /** Rises from the feet while sliding down a wall. */
  readonly #dust: readonly Phaser.GameObjects.Image[];
  /** Trail beside a Player who crouches in mid-air. */
  readonly #streaks: readonly Phaser.GameObjects.Image[];
  readonly tag: NameTag;

  constructor(scene: Phaser.Scene, player: PlayerView, isLocal: boolean) {
    const { color } = player;
    const shade = Phaser.Display.Color.HexStringToColor(color).darken(18).rgba;
    // Everyone else is behind the Player at this screen.
    this.#figure = scene.add.container(0, 0).setDepth(isLocal ? 2 : 1);

    const streak = bake(scene, `streak-${color}`, 5, 34, (ctx) => paper(ctx, [[2.5, 0], [5, 30], [2.5, 34], [0, 30]], { fill: color, rimWidth: 0.8 }), false);
    this.#streaks = [-1, 1].map((side) => image(scene, streak, 2.5, 34).setPosition(side * (WIDTH / 2 + 5), -12));
    this.#figure.add([...this.#streaks]);

    const boot = bake(scene, 'boot', 11, 9, (ctx) => paper(ctx, rounded(0, 0, 11, 9, 3), { fill: '#54382c', rimWidth: 1.2 }));
    this.#feet = [0, 1].map(() => new CutOut(scene, this.#figure, boot, [1.5, 2], 5.5, 4.5));

    this.#bodies = {
      standing: bodyKey(scene, color, shade, 'standing'),
      crouched: bodyKey(scene, color, shade, 'crouched'),
      onWall: bodyKey(scene, color, shade, 'onWall'),
    };
    this.#body = new CutOut(scene, this.#figure, this.#bodies.standing, [2, 3]);
    const face = bake(scene, 'face', 20, 14, drawFace, false);
    this.#eyes = image(scene, face, 10, 7);
    const arm = bake(scene, `arm-${color}`, 7, 14, (ctx) => {
      paper(ctx, rounded(0, 0, 7, 14, 3.4), { fill: shade, rimWidth: 1.1 });
      pin(ctx, 3.5, 3.4, 1.5);
    });
    this.#arm = image(scene, arm, 3.5, 3.4);
    const puff = bake(scene, 'puff', 10, 10, (ctx) => paper(ctx, handCut(disc(5, 5, 5), 3, 0.6, 3), { fill: '#fffaf0', rim: '#c3ab8c', rimWidth: 0.9 }), false);
    this.#dust = [0, 1, 2].map(() => image(scene, puff, 5, 5));
    this.#figure.add([this.#eyes, this.#arm, ...this.#dust]);
    this.tag = new NameTag(scene, player, isLocal);
  }

  show(body: Body): void {
    const [x, y] = [body.x * CELL_SIZE, body.y * CELL_SIZE];
    this.#figure.setPosition(x, y);
    // On a wall, a Player looks away from it, where a jump would lead.
    if (body.slidingOn !== 0) this.#figure.setScale(-body.slidingOn, 1);
    else if (Math.abs(body.vx) > TURNING_SPEED) this.#figure.setScale(Math.sign(body.vx), 1);
    const facing = this.#figure.scaleX;

    const height = bodyBox(body).height * CELL_SIZE;
    const pose = body.slidingOn !== 0 && !body.crouched ? 'onWall' : body.crouched ? 'crouched' : 'standing';
    const besideFeet = pose === 'onWall' ? WALL_FEET : 0;
    this.#body
      .use(this.#bodies[pose])
      .lift(2 * facing, 3)
      .place(-WIDTH / 2 + besideFeet, -height);
    this.#eyes.setPosition(besideFeet / 2 + 3, -height + (body.crouched ? 10 : 14));
    // Up in the air, swinging along on the ground.
    const isWalking = body.grounded && Math.abs(body.vx) > TURNING_SPEED;
    const swing = pose === 'onWall' ? 2.4 : !body.grounded ? 2.2 : isWalking ? Math.sin(x / STRIDE) * 0.9 : 0.15;
    this.#arm
      .setPosition(besideFeet / 2 - 4, -height + (body.crouched ? 15 : 25))
      .setRotation(swing)
      .setVisible(pose !== 'crouched');
    this.#showFeet(body, x, pose, facing);
    this.#showDust(body, y);
    const isDiving = body.crouched && !body.grounded && body.vy > STREAK_SPEED;
    for (const streak of this.#streaks) streak.setVisible(isDiving);
    this.tag.setAnchor(x, y - height - 4);
  }

  /** Feet walk on the ground, trail behind in mid-air, and push against a wall. */
  #showFeet(body: Body, x: number, pose: Pose, facing: number): void {
    const isWalking = body.grounded && Math.abs(body.vx) > TURNING_SPEED;
    this.#feet.forEach((foot, index) => {
      const side = index * 2 - 1;
      foot.lift(1.5 * facing, 2);
      if (pose === 'onWall') {
        foot.turn(Math.PI / 2).place(-(WIDTH - 9) / 2, -6 - index * 13);
        return;
      }
      const phase = x / STRIDE + index * Math.PI;
      const lift = isWalking ? Math.max(0, Math.sin(phase)) * 5 : 0;
      const trail = body.grounded ? 0 : Math.min(4, Math.abs(body.vx));
      foot.turn(isWalking ? -Math.max(0, Math.sin(phase)) * 0.4 : body.grounded ? 0 : 0.35).place(side * 6 - trail, -4.5 - lift);
    });
  }

  #showDust(body: Body, y: number): void {
    this.#dust.forEach((puff, index) => {
      // Follows the way down the wall, so that it needs no clock.
      const age = ((((y * 1.5) / DUST_RISE + index / this.#dust.length) % 1) + 1) % 1;
      puff
        .setVisible(body.slidingOn !== 0 && body.vy >= WALL_SLIDE_SPEED / 2)
        .setPosition(-WIDTH / 2 + 2 + age * 6, -age * DUST_RISE)
        .setScale((1.1 - age * 0.8) / 2);
    });
  }

  destroy(): void {
    this.#figure.destroy();
    this.tag.destroy();
  }
}

/** Most of it has exactly the colour of the Player, without any grain. */
function bodyKey(scene: Phaser.Scene, color: string, shade: string, pose: Pose): string {
  const { width, height } = BODIES[pose];
  return bake(scene, `puppet-${pose}-${color}`, width, height, (ctx) => {
    const shape: Point[] = [...rounded(0, 0, width, height, 10, 6)];
    paper(ctx, handCut(shape, 17, 0.6, 9), {
      fill: color,
      rim: CREAM,
      rimWidth: 2.2,
      grain: 0,
      light: 0,
      inside() {
        // A belly glued on below, and a stitched hem.
        ctx.fillStyle = shade;
        ctx.fillRect(0, height - 8, width, 8);
        line(ctx, [[3, height - 8], [width - 3, height - 8]], CREAM, 1.2, [2.4, 2.8]);
      },
    });
  });
}

/** Two googly eyes that look to the right. */
function drawFace(ctx: CanvasRenderingContext2D): void {
  for (const x of [5, 14]) {
    paper(ctx, disc(x, 7, 4.8, 6, 16), { fill: '#ffffff', rimWidth: 0.8, rim: '#d9cdb8', shadow: 1, grain: 0, light: 0 });
    ctx.fillStyle = '#2e2430';
    ctx.beginPath();
    ctx.arc(x + 1.7, 8, 2.7, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 1.6, 6.3, 1.4, 1.4);
  }
}

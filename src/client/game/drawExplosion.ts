import type Phaser from 'phaser';
import type { Box } from '../../shared/simulation/collision.ts';
import { CELL_SIZE, PIXEL } from './cells.ts';
import { chance, dither, frames, picture, texture } from './pixels/Art.ts';
import { burst, chip } from './pixels/burst.ts';
import { P } from './pixels/palette.ts';

const DEPTH = 6;
const FRAMES = 8;
const DURATION_MS = 720;
/** The area stays marked for a little longer, so that everyone sees what was cleared. */
const AREA_MS = 1200;
const HEAT = [0x3c2a4c, 0x5c4868, P.ember0, P.ember1, P.ember2, P.ember3, P.ember4, P.ember5];
const CHIPS = [P.stone2, P.wood2, P.ember3, P.earth3];

/** A Bomb clears this area: a ball of fire that turns into smoke, and chips of whatever was there. */
export function drawExplosion(scene: Phaser.Scene, area: Box): void {
  const [width, height] = [(area.width * CELL_SIZE) / PIXEL, (area.height * CELL_SIZE) / PIXEL];
  const [left, top] = [(area.x * CELL_SIZE) / PIXEL, (area.y * CELL_SIZE) / PIXEL];
  const [x, y] = [(left + width / 2) * PIXEL, (top + height / 2) * PIXEL];

  const mark = texture(scene, `cleared-${width}-${height}`, width, height, (art) => {
    art.fill((px, py) => (dither(px, py, 0.3) ? P.ember3 : undefined), 0.7);
    for (let i = 0; i < width; i++) for (const edge of [0, height - 1]) if (i % 6 < 4) art.dot(i, edge, P.ember4);
    for (let i = 0; i < height; i++) for (const edge of [0, width - 1]) if (i % 6 < 4) art.dot(edge, i, P.ember4);
  });
  const cleared = picture(scene, mark, left, top).setDepth(DEPTH);
  scene.time.delayedCall(AREA_MS, () => cleared.destroy());

  const size = Math.round(Math.min(width, height) * 1.5);
  const ball = frames(scene, `explosion-${size}`, FRAMES, size, size, (art, frame) => paintBall(art, frame));
  const fire = scene.add.image(x, y, ball[0]!).setScale(PIXEL).setDepth(DEPTH);
  scene.tweens.addCounter({
    from: 0,
    to: FRAMES - 0.01,
    duration: DURATION_MS,
    onUpdate: (tween) => fire.setTexture(ball[Math.floor(tween.getValue() ?? 0)]!),
    onComplete: () => fire.destroy(),
  });

  const pieces = Array.from({ length: 16 }, (_, index) => {
    const direction = (index / 16) * Math.PI * 2;
    const speed = 210 + (index % 3) * 80;
    return {
      key: chip(scene, CHIPS[index % CHIPS.length]!, 2 + (index % 2)),
      vx: Math.cos(direction) * speed,
      vy: Math.sin(direction) * speed - 120,
      ms: 700 + (index % 4) * 80,
    };
  });
  burst(scene, x, y, pieces, 700, DEPTH);
}

/** Round clouds that grow, cool down and fall apart. */
function paintBall(art: { width: number; fill(color: (x: number, y: number) => number | undefined): void; outline(color: number): void }, frame: number): void {
  const half = (art.width - 1) / 2;
  const reach = half * [0.42, 0.78, 0.92, 0.97, 1, 1, 1, 1][frame]!;
  const puffs = Array.from({ length: 11 }, (_, i) => {
    const direction = (i / 10) * Math.PI * 2 + chance(i, 6) * 0.5;
    const away = i === 10 ? 0 : reach * (0.42 + chance(i, 3) * 0.3);
    const shrink = Math.max(0, frame - 4) * 2.6;
    return {
      x: half + Math.cos(direction) * away,
      y: half + Math.sin(direction) * away - Math.max(0, frame - 3) * 1.5,
      r: Math.max(0, reach * (i === 10 ? 0.62 : 0.2 + chance(i, 4) * 0.24) - shrink * (i === 10 ? 2.4 : 1)),
      heat: chance(i, 5),
    };
  });
  art.fill((x, y) => {
    let level = -1;
    for (const puff of puffs) {
      const d = Math.hypot(x - puff.x, y - puff.y) / (puff.r || 0.001);
      // Lit from its own middle at first, and then from the upper left like smoke.
      const light = 1 - d * 0.75 - Math.max(0, frame - 3) * 0.05 * (x - puff.x + y - puff.y) / 4;
      if (d < 1) level = Math.max(level, light + puff.heat * 0.4);
    }
    if (level < 0) return undefined;
    const heat = level * 5.2 + (chance(x >> 2, y >> 2, frame) - 0.5) * 1.1 + 3.2 - frame * 0.95;
    const whole = Math.floor(heat);
    return HEAT[Math.max(0, Math.min(HEAT.length - 1, whole + (dither(x, y, heat - whole) ? 1 : 0)))];
  });
  art.outline(P.ink);
}

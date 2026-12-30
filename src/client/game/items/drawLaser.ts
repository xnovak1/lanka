import type Phaser from 'phaser';
import { boxesOf, BURST_STEPS, distanceAt, pointOn, type Flight, type Path } from '../../../shared/items/projectiles.ts';
import { LASER, STEPS_PER_SECOND } from '../../../shared/simulation/tuning.ts';
import { CELL, CELL_SIZE, PIXEL } from '../cells.ts';
import { frames, picture, snap, texture } from '../pixels/Art.ts';
import { P } from '../pixels/palette.ts';
import type { Drawing } from './Drawing.ts';

const PERIOD = LASER.everySeconds * STEPS_PER_SECOND;
/** How bright the lens is before it fires: dark, glowing, and white. */
const GLOW = 3;
/** The part of the time between two bolts in which it charges. */
const CHARGING = 0.45;
const BURST_FRAMES = 3;
/** Map pixels between the dots that show where the bolts go. */
const DOTS = 16;

/** A steel turret with a red lens, a dotted line along its way, and glowing bolts. */
export const drawLaser: Drawing = (scene, figure, _, { path, onMap, behindOnMap }) => {
  const bodies = frames(scene, 'laser', GLOW, CELL, CELL, (art, glow) => {
    const last = CELL - 1;
    art.rect(1, 5, CELL - 2, CELL - 6, P.stone2);
    art.rect(1, 5, CELL - 2, 1, P.stone4);
    art.rect(1, 5, 1, CELL - 6, P.stone3);
    art.rect(last - 1, 6, 1, CELL - 7, P.stone1);
    art.rect(1, last - 1, CELL - 2, 1, P.stone0);
    // Warning stripes around the base.
    for (let y = 11; y < 14; y++) for (let x = 2; x < last - 1; x++) art.dot(x, y, (x + y) % 6 < 3 ? P.danger : P.stone4);
    // The barrel, up to the edge of the cell.
    art.rect(4, 1, 8, 5, P.stone1);
    art.rect(4, 1, 1, 5, P.stone3);
    art.rect(5, 1, 6, 3, [P.blood, P.danger, P.dangerLight][glow]!);
    art.rect(6, 1, 4, 2, [P.danger, P.dangerLight, P.white][glow]!);
    // How far it is charged.
    for (let i = 0; i < 3; i++) art.rect(4 + i * 3, 8, 2, 2, i <= glow ? P.ember4 : P.stone0);
    art.outline(P.ink);
  });
  const body = picture(scene, bodies[0]!);
  figure.add(body);

  if (path) behindOnMap.add(dotsAlong(scene, path));
  const bolts = scene.add.graphics();
  onMap.add(bolts);
  const bursts: Phaser.GameObjects.Image[] = [];

  return ({ step, state }) => {
    const charge = ((step % PERIOD) / PERIOD - 1 + CHARGING) / CHARGING;
    body.setTexture(bodies[charge <= 0 ? 0 : charge < 0.65 ? 1 : 2]!);
    bolts.clear();
    for (const burst of bursts) burst.setVisible(false);
    if (!path) return;
    ((state ?? []) as readonly Flight[]).forEach((flight, index) => {
      if (flight.stoppedAt === undefined || step < flight.stoppedAt) return drawBolt(bolts, path, flight, step);
      const age = (step - flight.stoppedAt) / BURST_STEPS;
      if (age >= 1) return;
      const burst = (bursts[index] ??= addBurst(scene, onMap));
      const { x, y } = pointOn(path, distanceAt(LASER, flight, step));
      burst
        .setTexture(burstPictures(scene)[Math.floor(age * BURST_FRAMES)]!)
        .setPosition(snap(x * CELL_SIZE), snap(y * CELL_SIZE))
        .setVisible(true);
    });
  };
};

/** A white core with a red glow around it. */
function drawBolt(g: Phaser.GameObjects.Graphics, path: Path, flight: Flight, step: number): void {
  const boxes = boxesOf(LASER, path, flight, step).map(({ x, y, width, height }) => {
    const [left, top] = [snap(x * CELL_SIZE), snap(y * CELL_SIZE)];
    return { left, top, width: snap((x + width) * CELL_SIZE) - left, height: snap((y + height) * CELL_SIZE) - top };
  });
  const layers = [
    [PIXEL, P.danger, 0.45],
    [0, P.danger, 1],
    [-PIXEL, P.ember5, 1],
  ] as const;
  for (const [grow, color, alpha] of layers) {
    g.fillStyle(color, alpha);
    for (const { left, top, width, height } of boxes) {
      if (width + 2 * grow > 0 && height + 2 * grow > 0) g.fillRect(left - grow, top - grow, width + 2 * grow, height + 2 * grow);
    }
  }
}

/** Faint dots, so that everyone can see where it is dangerous. */
function dotsAlong(scene: Phaser.Scene, path: Path): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  for (const { x, y, direction, length } of path) {
    for (let along = DOTS / 2; along < length * CELL_SIZE; along += DOTS) {
      const [left, top] = [x * CELL_SIZE + direction.x * along - PIXEL, y * CELL_SIZE + direction.y * along - PIXEL];
      g.fillStyle(P.ink, 0.35).fillRect(left - PIXEL, top - PIXEL, 4 * PIXEL, 4 * PIXEL);
      g.fillStyle(P.danger, 0.8).fillRect(left, top, 2 * PIXEL, 2 * PIXEL);
    }
  }
  return g;
}

function addBurst(scene: Phaser.Scene, container: Phaser.GameObjects.Container): Phaser.GameObjects.Image {
  const image = scene.add.image(0, 0, burstPictures(scene)[0]!).setScale(PIXEL);
  container.add(image);
  return image;
}

function burstPictures(scene: Phaser.Scene): string[] {
  const rays = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;
  return Array.from({ length: BURST_FRAMES }, (_, frame) =>
    texture(scene, `laser-burst-${frame}`, 14, 14, (art) => {
      if (frame === 0) art.rect(5, 5, 4, 4, P.ember5);
      for (const [x, y] of rays) {
        const far = (x !== 0 && y !== 0 ? 2 : 3) + frame;
        art.rect(6 + x * far, 6 + y * far, 2, 2, frame === 2 ? P.danger : P.dangerLight);
      }
    }),
  );
}

import Phaser from 'phaser';
import { flameLength } from '../../../shared/items/combos/flamethrower.ts';
import { fireAt } from '../../../shared/items/definitions/fireplace.ts';
import { CELL_SIZE, INK } from '../cells.ts';
import type { ComboDrawing } from './comboDrawings.ts';

const MIDDLE = CELL_SIZE / 2;
const ORANGE = 0xf4511e;
const AMBER = 0xffa726;
const PALE = 0xfff3a8;
/** Pixels between the points along the edge of the flames. */
const DETAIL = 6;

/** A nozzle on the fan, and a jet of fire that shows the same as the fireplace: cold, sparks, or flames. */
export const drawFlamethrower: ComboDrawing = (scene, figure, [fan], map) => {
  const length = flameLength(fan, map) * CELL_SIZE;
  // Turned like the fan, with (0, 0) where the air comes out, and the flames going up from there.
  const jet = scene.add.graphics({ y: -MIDDLE });
  const nozzle = scene.add.graphics({ y: -MIDDLE });
  nozzle.fillStyle(INK).fillRoundedRect(-14, 0, 28, 9, 3);
  nozzle.fillStyle(AMBER).fillRoundedRect(-11, 2.5, 22, 4, 2);
  figure.add(
    scene.add
      .container((fan.x + 0.5) * CELL_SIZE, (fan.y + 0.5) * CELL_SIZE, [jet, nozzle])
      .setAngle(fan.rotation * 90),
  );

  return (step) => {
    jet.clear();
    if (length <= 0) return;
    const fire = fireAt(step);
    if (fire === 'burning') return burn(jet, length, step);
    // A trace of how far the flames will reach.
    flames(jet, ORANGE, 0.3, 26, length, 0);
    if (fire === 'warning') warn(jet, length, step);
  };
};

function burn(g: Phaser.GameObjects.Graphics, length: number, step: number): void {
  const flicker = Math.sin(step * 0.55) * 0.04;
  flames(g, INK, 1, 32, length, step);
  flames(g, ORANGE, 1, 26, length - 3, step);
  flames(g, AMBER, 1, 17, length * (0.82 + flicker), step + 4);
  flames(g, PALE, 1, 8, length * (0.55 - flicker), step + 8);
}

function warn(g: Phaser.GameObjects.Graphics, length: number, step: number): void {
  const pilot = Math.min(length, 20 + Math.sin(step * 0.9) * 3);
  flames(g, INK, 1, 22, pilot, step);
  flames(g, AMBER, 1, 16, pilot - 3, step);
  const sparks = Math.ceil(length / 20);
  for (let i = 0; i < sparks; i++) {
    const along = (step / 40 + i / sparks) % 1;
    const x = Math.sin(i * 2.4 + along * 7) * 8;
    const y = -4 - along * (length - 8);
    g.fillStyle(INK).fillCircle(x, y, 4 - along);
    g.fillStyle(0xffd54f).fillCircle(x, y, 2.6 - along * 0.8);
  }
}

/** A jet from the nozzle, narrow at first and with a blunt end. Its edges ripple outwards as steps pass. */
function flames(
  g: Phaser.GameObjects.Graphics,
  color: number,
  alpha: number,
  width: number,
  length: number,
  step: number,
): void {
  const edge = (side: -1 | 1) => {
    const points = [];
    const count = Math.max(4, Math.ceil(length / DETAIL));
    for (let i = 0; i <= count; i++) {
      const y = (i / count) * length;
      const opening = Math.min(1, 0.45 + y / 50);
      // Rounds off the last few pixels.
      const left = Math.min(1, (length - y) / (width / 2));
      const half = (width / 2) * opening * Math.sqrt(1 - (1 - left) ** 2);
      const ripple = 1 - 0.14 * (1 + Math.sin(y * 0.16 - step * 0.6 + side));
      points.push(new Phaser.Math.Vector2(side * half * ripple, -y));
    }
    return points;
  };
  g.fillStyle(color, alpha).fillPoints([...edge(-1), ...edge(1).reverse()], true);
}

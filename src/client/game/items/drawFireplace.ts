import Phaser from 'phaser';
import { fireAt } from '../../../shared/items/definitions/fireplace.ts';
import { CELL_SIZE, DANGER, INK } from '../cells.ts';
import type { Drawing } from './Drawing.ts';

const MIDDLE = CELL_SIZE / 2;
const BOTTOM = 2 * CELL_SIZE;
/** The top of the logs, where the flames begin. */
const LOGS = BOTTOM - 13;
const HEIGHT = LOGS - 3;

/** Logs on a red grate. It is cold while safe, glows and throws sparks as a warning, and then burns. */
export const drawFireplace: Drawing = (scene, figure) => {
  const flames = scene.add.graphics();
  const hearth = scene.add.graphics();
  hearth.fillStyle(INK).fillRoundedRect(3, LOGS - 2, CELL_SIZE - 6, 9, 4);
  hearth.fillStyle(0x9c5a3c).fillRoundedRect(5, LOGS, CELL_SIZE - 10, 5, 2);
  hearth.fillStyle(INK).fillRoundedRect(0, BOTTOM - 9, CELL_SIZE, 9, 3);
  hearth.fillStyle(DANGER);
  for (const x of [3, 12.5, 22]) hearth.fillRect(x, BOTTOM - 6, 7, 3);
  figure.add([flames, hearth]);

  return ({ step }) => {
    flames.clear();
    const fire = fireAt(step);
    if (fire === 'burning') return burn(flames, step);
    // A trace of how high the flames will reach.
    flame(flames, 0xf4511e, 0.3, 26, HEIGHT, 0);
    if (fire === 'warning') warn(flames, step);
  };
};

function burn(g: Phaser.GameObjects.Graphics, step: number): void {
  const flicker = Math.sin(step * 0.55);
  const sway = Math.sin(step * 0.31) * 3;
  flame(g, INK, 1, 31, HEIGHT, sway);
  flame(g, 0xf4511e, 1, 26, HEIGHT - 5, sway);
  flame(g, 0xffa726, 1, 18, HEIGHT * 0.66 + flicker * 3, -sway);
  flame(g, 0xfff3a8, 1, 9, HEIGHT * 0.36 - flicker * 2, sway);
}

function warn(g: Phaser.GameObjects.Graphics, step: number): void {
  const flicker = Math.sin(step * 0.9);
  flame(g, INK, 1, 24, 16 + flicker * 2, 0);
  flame(g, 0xffa726, 1, 18, 12 + flicker * 2, 0);
  for (let i = 0; i < 4; i++) {
    const risen = (step / 24 + i / 4) % 1;
    const x = MIDDLE + Math.sin(i * 2.4 + risen * 4) * 9;
    const y = LOGS - 8 - risen * (HEIGHT - 14);
    g.fillStyle(INK).fillCircle(x, y, 4 - risen * 1.5);
    g.fillStyle(0xffd54f).fillCircle(x, y, 2.6 - risen * 1.2);
  }
}

/** A drop standing on the logs, with its tip moved sideways. */
function flame(
  g: Phaser.GameObjects.Graphics,
  color: number,
  alpha: number,
  width: number,
  height: number,
  sway: number,
): void {
  const points = [];
  for (let i = 0; i <= 24; i++) {
    const along = i / 12 - 1;
    const up = 1 - Math.abs(along);
    // Widest near the bottom and pointed at the top.
    const half = (width / 2) * Math.sqrt(1 - up) * (0.72 + 1.1 * up * (1 - up));
    points.push(new Phaser.Math.Vector2(MIDDLE + Math.sign(along) * half + sway * up * up, LOGS + 3 - up * height));
  }
  g.fillStyle(color, alpha).fillPoints(points, true);
}

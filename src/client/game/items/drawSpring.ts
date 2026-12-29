import Phaser from 'phaser';
import { CELL_SIZE, INK } from '../cells.ts';
import type { Drawing } from './Drawing.ts';

const COILS = 2;
const BASE = 5;
const PLATE = 7;
/** Pixels from the top of the cell to the plate, at rest and just after a launch. */
const REST = 9;
const STRETCHED = -12;
/** Steps until it is back at rest. */
const RECOIL = 24;

/** A coil below a plate. It shoots out when somebody touches it. */
export const drawSpring: Drawing = (scene, figure) => {
  const g = scene.add.graphics({ lineJoin: 'round' });
  figure.add(g);
  let drawnAt: number | undefined;

  return ({ step, state }) => {
    const touchedAt = state as number | null;
    const age = touchedAt === null ? RECOIL : Math.min(RECOIL, Math.max(0, step - touchedAt));
    const plate = REST + (STRETCHED - REST) * (1 - age / RECOIL) ** 2;
    if (plate === drawnAt) return;
    drawnAt = plate;

    const [top, bottom] = [plate + PLATE, CELL_SIZE - BASE];
    const zigzag = Array.from({ length: COILS * 2 + 1 }, (_, index) => {
      const y = top + ((bottom - top) * index) / (COILS * 2);
      return new Phaser.Math.Vector2(index % 2 === 0 ? 8 : CELL_SIZE - 8, y);
    });
    g.clear();
    g.lineStyle(6, INK).strokePoints(zigzag);
    g.lineStyle(2.5, 0xe8edff).strokePoints(zigzag);
    g.fillStyle(INK).fillRoundedRect(2, bottom, CELL_SIZE - 4, BASE, 2);
    g.fillStyle(INK).fillRoundedRect(1, plate, CELL_SIZE - 2, PLATE + 2, 4);
    g.fillStyle(0xb8a0ff).fillRoundedRect(3.5, plate + 2.5, CELL_SIZE - 7, PLATE - 3, 2);
  };
};

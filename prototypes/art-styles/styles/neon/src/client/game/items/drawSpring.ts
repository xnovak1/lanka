import { CELL_SIZE } from '../cells.ts';
import { baked, clip, css, scaled, STEEL, tube } from '../neon.ts';
import type { Drawing } from './Drawing.ts';

const COLOR = 0xc58bff;
const BASE = 5;
const PLATE = 6;
/** Pixels from the top of the cell to the plate, at rest and just after a launch. */
const REST = 9;
const STRETCHED = -12;
/** Steps until it is back at rest. */
const RECOIL = 24;
/** The height of the coil at rest. */
const COIL = CELL_SIZE - BASE - REST - PLATE;

/** A coiled tube below a bright plate. It shoots out when somebody touches it. */
export const drawSpring: Drawing = (scene, figure) => {
  const base = baked(scene, 'item-spring-base', CELL_SIZE, BASE, (ctx) => {
    ctx.fillStyle = css(STEEL);
    ctx.beginPath();
    ctx.roundRect(2, 0, CELL_SIZE - 4, BASE, 1.5);
    ctx.fill();
    clip(ctx, 8, 2.5, 4, 3);
    clip(ctx, CELL_SIZE - 8, 2.5, 4, 3);
  });
  base.setY(CELL_SIZE - BASE);
  const coil = baked(scene, 'item-spring-coil', CELL_SIZE, COIL, (ctx) => {
    tube(ctx, COLOR, `M8 0L24 ${COIL * 0.25}L8 ${COIL * 0.5}L24 ${COIL * 0.75}L8 ${COIL}`, { width: 2.6, glow: 6 });
  });
  const plate = baked(scene, 'item-spring-plate', CELL_SIZE, PLATE, (ctx) => {
    ctx.fillStyle = css(0x2a1540);
    ctx.beginPath();
    ctx.roundRect(0, 0, CELL_SIZE, PLATE + 2, 3);
    ctx.fill();
    tube(ctx, COLOR, `M4 3H${CELL_SIZE - 4}`, { width: 4.4, glow: 10 });
  });
  figure.add([base, coil, plate]);
  let drawnAt: number | undefined;

  return ({ step, state }) => {
    const touchedAt = state as number | null;
    const age = touchedAt === null ? RECOIL : Math.min(RECOIL, Math.max(0, step - touchedAt));
    const top = REST + (STRETCHED - REST) * (1 - age / RECOIL) ** 2;
    if (top === drawnAt) return;
    drawnAt = top;
    plate.setY(top);
    coil.setY(top + PLATE).setScale(scaled(1), scaled((CELL_SIZE - BASE - top - PLATE) / COIL));
  };
};

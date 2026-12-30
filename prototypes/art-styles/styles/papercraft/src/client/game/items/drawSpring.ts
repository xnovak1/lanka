import { CELL_SIZE } from '../cells.ts';
import { bake, CutOut, handCut, liftIn, paper, rounded, trace } from '../paper.ts';
import type { Drawing } from './Drawing.ts';

const FOLDS = 5;
const BASE = 5;
const PLATE = 8;
/** Pixels from the top of the cell to the plate, at rest and just after a launch. */
const REST = 9;
const STRETCHED = -12;
/** Steps until it is back at rest. */
const RECOIL = 24;
/** How tall the folded strip was drawn. */
const COIL = CELL_SIZE - BASE - REST - PLATE + 4;

/** A concertina of folded paper below a purple plate. It shoots out when somebody touches it. */
export const drawSpring: Drawing = (scene, figure) => {
  const lift = liftIn(figure, 2.5);
  const coilKey = bake(scene, 'concertina', CELL_SIZE, COIL, (ctx) => {
    const fold = COIL / FOLDS;
    for (let i = 0; i < FOLDS; i++) {
      const [inFront, y] = [i % 2 === 0, i * fold];
      trace(ctx, inFront ? [[6, y], [27, y], [25, y + fold], [8, y + fold]] : [[8, y], [25, y], [27, y + fold], [6, y + fold]]);
      ctx.fillStyle = inFront ? '#fffaf0' : '#a78fd0';
      ctx.fill();
      ctx.strokeStyle = '#6a4fa0';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  });
  const baseKey = bake(scene, 'spring-base', CELL_SIZE, CELL_SIZE, (ctx) => {
    paper(ctx, rounded(2, CELL_SIZE - BASE, CELL_SIZE - 4, BASE, 2), { fill: '#6a4fa0', rimWidth: 1 });
  });
  const plateKey = bake(scene, 'spring-plate', CELL_SIZE, PLATE, (ctx) => {
    paper(ctx, handCut(rounded(0.5, 0, CELL_SIZE - 1, PLATE, 3), 5, 0.5), { fill: '#8f6bd1', rimWidth: 1.5 });
    // Up it goes.
    paper(ctx, [[16, 1.6], [20.5, 6.2], [11.5, 6.2]], { fill: '#ffe07a', rimWidth: 0, grain: 0 });
  });
  const coil = new CutOut(scene, figure, coilKey, lift, 0, 0);
  new CutOut(scene, figure, baseKey, lift);
  const top = new CutOut(scene, figure, plateKey, lift);
  let shownAt: number | undefined;

  return ({ step, state }) => {
    const touchedAt = state as number | null;
    const age = touchedAt === null ? RECOIL : Math.min(RECOIL, Math.max(0, step - touchedAt));
    const plate = REST + (STRETCHED - REST) * (1 - age / RECOIL) ** 2;
    if (plate === shownAt) return;
    shownAt = plate;
    top.place(0, plate);
    const from = plate + PLATE - 2;
    coil.place(0, from).stretch(1, (CELL_SIZE - BASE + 2 - from) / COIL);
  };
};

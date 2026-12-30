import type Phaser from 'phaser';
import type { Box } from '../../shared/simulation/collision.ts';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { lavaAt, liftAt, pressAt, pressHead, type Lift, type Press } from '../../shared/simulation/machines.ts';
import { FAN_RISE_SPEED, PRESS, STEPS_PER_SECOND } from '../../shared/simulation/tuning.ts';
import { CELL, CELL_SIZE, PIXEL } from './cells.ts';
import type { PitLook } from './looks/Look.ts';
import { chance, dither, frames, picture, snap, texture } from './pixels/Art.ts';
import { LAVA_FRAMES, LAVA_HEIGHT, paintLava, paintLavaBody, SURFACE } from './pixels/lava.ts';
import { P } from './pixels/palette.ts';

/** Behind all Items, like the streams of their fans. */
const WIND_DEPTH = 0.04;
const RAIL_DEPTH = 0.06;
/** Among the Items of their kind. */
const LIFT_DEPTH = 0.16;
const PRESS_DEPTH = 0.36;
/** In front of everything it has covered, but behind the Players. */
const LAVA_DEPTH = 0.9;
const STEPS_PER_LAVA_FRAME = 10;
/** Cells that hold one streak of wind. */
const CELLS_PER_STREAK = 4;
const GUST = 13;

/** Draws the parts of a Map that move. Returns a function that shows them at a step of a Run. */
export function drawMachines(scene: Phaser.Scene, map: GameMap, pit: PitLook): (step?: number) => void {
  const shown = [
    ...map.updrafts.map((updraft) => drawUpdraft(scene, updraft)),
    ...map.lifts.map((lift) => drawLift(scene, lift)),
    ...map.presses.map((press) => drawPress(scene, press)),
    ...(map.risingLava ? [drawRisingLava(scene, map, pit)] : []),
  ];
  const show = (step = 0) => {
    for (const each of shown) each(step);
  };
  show();
  return show;
}

/** A column of air with streaks that rise as fast as it carries Players. */
function drawUpdraft(scene: Phaser.Scene, { x, y, width, height }: Box): (step: number) => void {
  const [w, h] = [width * CELL, height * CELL];
  const column = texture(scene, `updraft-${width}-${height}`, w, h, (art) => {
    art.fill((i, j) => {
      const fromSide = Math.min(i, w - 1 - i) / 6;
      return dither(i, j, Math.min(0.42, fromSide * 0.4) * Math.min(1, (j + 8) / 40)) ? P.white : undefined;
    }, 0.5);
  });
  // A pale line with a darker edge, or it would be lost in a bright sky.
  const gust = texture(scene, 'updraft-gust', 3, GUST, (art) => {
    for (let j = 0; j < GUST; j++) if (j < 9 || j === 11) [P.white, P.white, P.ice1].forEach((color, i) => art.dot(i, j, color));
  });
  picture(scene, column, x * CELL, y * CELL).setDepth(WIND_DEPTH);
  const way = h - GUST;
  const streaks = Array.from({ length: Math.ceil((width * height) / CELLS_PER_STREAK) }, (_, index) => ({
    image: picture(scene, gust, x * CELL + 1 + Math.floor(chance(index, x) * (w - 5))).setDepth(WIND_DEPTH),
    // Evenly along the column, in a different order from their places across it.
    start: (index * 0.618) % 1,
  }));
  return (step) => {
    for (const { image, start } of streaks) {
      const progress = (start + (step * FAN_RISE_SPEED * CELL) / STEPS_PER_SECOND / way) % 1;
      image.setY((y * CELL + Math.round((1 - progress) * way)) * PIXEL).setAlpha(progress > 0.85 || progress < 0.08 ? 0.35 : 0.85);
    }
  };
}

/** A steel floor with lamps, on a rail that shows how far it goes. */
function drawLift(scene: Phaser.Scene, lift: Lift): (step: number) => void {
  const { from, dx, dy } = lift;
  const [w, h] = [from.width * CELL, from.height * CELL];
  const [length, isUpright] = [Math.max(Math.abs(dx), Math.abs(dy)) * CELL, dy !== 0];
  const rail = texture(scene, `rail-${isUpright}-${length}`, isUpright ? 7 : length + 7, isUpright ? length + 7 : 7, (art) => {
    for (let along = 0; along < length + 5; along++) {
      for (let across = 0; across < 3; across++) {
        const color = across === 1 && along % 6 < 3 ? P.gold : [P.stone2, P.stone0, P.stone1][across]!;
        art.dot(...(isUpright ? ([across + 2, along + 1] as const) : ([along + 1, across + 2] as const)), color);
      }
    }
    art.outline(P.ink);
  });
  const [middleX, middleY] = [from.x * CELL + w / 2, from.y * CELL + h / 2];
  picture(scene, rail, Math.round(middleX + Math.min(0, dx) * CELL - 3), Math.round(middleY + Math.min(0, dy) * CELL - 3)).setDepth(RAIL_DEPTH);

  const floor = texture(scene, `map-lift-${from.width}`, w, h, (art) => {
    art.rect(1, 1, w - 2, 1, P.ember5);
    art.rect(1, 2, w - 2, 2, P.gold);
    art.rect(1, 4, w - 2, 1, 0xb06a2c);
    art.rect(2, 5, w - 4, h - 8, P.stone1);
    art.rect(2, 5, w - 4, 1, P.stone3);
    art.rect(2, h - 4, w - 4, 2, P.stone0);
    for (let x = 6; x < w - 6; x += 9) {
      art.rect(x, 7, 4, 3, P.ink);
      art.rect(x + 1, 7, 2, 2, P.teal3);
    }
    art.outline(P.ink);
  });
  const image = picture(scene, floor).setDepth(LIFT_DEPTH);
  return (step) => {
    const { x, y } = liftAt(lift, step);
    image.setPosition(snap(x * CELL_SIZE), snap(y * CELL_SIZE));
  };
}

/** A heavy head on a rod, which trembles before it drops. Striped below, where it kills, with a tread on its ledges. */
function drawPress(scene: Phaser.Scene, press: Press): (step: number) => void {
  const [w, headHeight, reach] = [press.width * CELL, PRESS.headHeight * CELL, press.reach * CELL];
  const [left, top] = [press.x * CELL, press.y * CELL];
  // Where it lands, so that everyone can see where not to stand.
  const mark = texture(scene, `press-mark-${press.width}`, w, 5, (art) => {
    art.fill((x, y) => ((x + y) % 8 < 4 ? P.danger : P.white), 0.55);
  });
  picture(scene, mark, left, top + Math.ceil(press.reach) * CELL - 5).setDepth(WIND_DEPTH);
  const ledge = PRESS.ledge * CELL;
  const rodWidth = w - 2 * ledge;
  const rod = texture(scene, `press-rod-${press.width}-${press.reach}`, rodWidth, reach, (art) => {
    art.fill((x, y) => {
      if (x === 0 || x === rodWidth - 1) return P.ink;
      if (y % 8 === 0) return P.stone0;
      return x < 3 ? P.stone4 : x < rodWidth / 2 ? P.stone2 : x > rodWidth - 4 ? P.stone0 : P.stone1;
    });
  });
  const head = texture(scene, `press-head-${press.width}`, w, headHeight, (art) => {
    // The same colours as a lift, because both can be stood on.
    art.rect(1, 1, w - 2, 1, P.ember5);
    art.rect(1, 2, w - 2, 2, P.gold);
    art.rect(1, 4, w - 2, 1, P.ink);
    for (let y = 5; y < headHeight - 1; y++) for (let x = 1; x < w - 1; x++) art.dot(x, y, (x + y) % 10 < 5 ? P.danger : P.white);
    art.rect(1, headHeight - 2, w - 2, 1, P.blood);
    art.outline(P.ink);
    for (const x of [0, w - 1]) art.rect(x, 0, 1, headHeight, P.ink);
    art.rect(0, 0, w, 1, P.ink);
    art.rect(0, headHeight - 1, w, 1, P.ink);
  });
  const piston = picture(scene, rod, left + ledge, top).setDepth(PRESS_DEPTH);
  const block = picture(scene, head, left, top).setDepth(PRESS_DEPTH);
  return (step) => {
    const down = Math.round((pressHead(press, step).y - press.y) * CELL);
    const shake = pressAt(press, step).motion === 'warning' ? (Math.floor(step / 3) % 2 === 0 ? 1 : -1) : 0;
    block.setPosition((left + shake) * PIXEL, (top + down) * PIXEL);
    // Only the lower end of the piston has come out of the ceiling.
    piston.setCrop(0, reach - down, rodWidth, down).setPosition((left + ledge + shake) * PIXEL, (top + down - reach) * PIXEL);
  };
}

/** Lava that floods the Map from below. */
function drawRisingLava(scene: Phaser.Scene, map: GameMap, pit: PitLook): (step: number) => void {
  const [width, height] = [map.width * CELL, map.height * CELL];
  const surfaces = frames(scene, 'risen-lava', LAVA_FRAMES, width, LAVA_HEIGHT, (art, frame) => paintLava(art, frame, pit));
  const body = picture(scene, texture(scene, 'risen-lava-body', width, height, (art) => paintLavaBody(art, pit))).setDepth(LAVA_DEPTH);
  const surface = picture(scene, surfaces[0]!).setDepth(LAVA_DEPTH);
  return (step) => {
    const top = Math.round(lavaAt(map, step) * CELL) - SURFACE;
    surface.setTexture(surfaces[Math.floor(step / STEPS_PER_LAVA_FRAME) % LAVA_FRAMES]!).setY(top * PIXEL);
    body.setY((top + LAVA_HEIGHT) * PIXEL);
  };
}

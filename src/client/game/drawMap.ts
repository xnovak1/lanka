import type Phaser from 'phaser';
import type { Scenery } from '../../shared/protocol.ts';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { CELL } from './cells.ts';
import type { Look } from './looks/Look.ts';
import { type Art, dither, frames, picture, texture } from './pixels/Art.ts';
import { LAVA_FRAMES, LAVA_HEIGHT, paintLava } from './pixels/lava.ts';
import { P } from './pixels/palette.ts';
import { paintTerrain } from './pixels/terrain.ts';

const LAVA_FRAME_MS = 170;
const FLAG_FRAMES = 4;

/** Draws what is behind the Map, the pit, the start, every finish and the terrain. Only the pit and the flags move. */
export function drawMap(scene: Phaser.Scene, map: GameMap, look: Look, scenery: Scenery): void {
  const [width, height] = [map.width * CELL, map.height * CELL];
  picture(scene, texture(scene, 'scenery', width, height, (art) => look.paintBackdrop(art, scenery)));
  const lavaFrames = frames(scene, 'lava', LAVA_FRAMES, width, LAVA_HEIGHT, (art, frame) => paintLava(art, frame, look.pit));
  const lava = picture(scene, lavaFrames[0]!, 0, height - LAVA_HEIGHT);

  const { start, finishes } = map;
  picture(scene, texture(scene, 'start', 40, 44, (art) => paintStart(art, look.sign)), start.x * CELL - 2, (start.y + start.height) * CELL - 44);
  const flagFrames = frames(scene, 'flag', FLAG_FRAMES, 14, 12, paintFlag);
  const flags = finishes.flatMap((finish) => {
    const [gateWidth, gateHeight] = [finish.width * CELL + 8, finish.height * CELL + 10];
    const [left, floor] = [finish.x * CELL - 4, (finish.y + finish.height) * CELL];
    const gate = texture(scene, `finish-${gateWidth}-${gateHeight}`, gateWidth, gateHeight, paintFinish);
    picture(scene, gate, left, floor - gateHeight);
    return [left + 2, left + gateWidth - 5].map((x) => picture(scene, flagFrames[0]!, x, floor - gateHeight - 10));
  });

  const terrain = texture(scene, 'terrain', width, height, (art) => {
    paintTerrain(art, map, look.terrain);
    look.decorate?.(art);
  });
  picture(scene, terrain);

  let ticks = 0;
  scene.time.addEvent({
    delay: LAVA_FRAME_MS,
    loop: true,
    callback: () => {
      ticks++;
      lava.setTexture(lavaFrames[ticks % LAVA_FRAMES]!);
      flags.forEach((flag, index) => flag.setTexture(flagFrames[(ticks + index) % FLAG_FRAMES]!));
    },
  });
}

const ARROWS: Record<Look['sign'], readonly string[]> = {
  right: ['.........G....', '.........GG...', 'GGGGGGGGGGGG..', 'GGGGGGGGGGGGG.', 'GGGGGGGGGGGG..', '.........GG...', '.........G....'],
  up: ['......G.......', '.....GGG......', '....GGGGG.....', '...GGGGGGG....', '.....GGG......', '.....GGG......', '.....GGG......'],
  'up and down': ['..G......G....', '.GGG.....G....', 'GGGGG....G....', '..G......G....', '..G....GGGGG..', '..G.....GGG...', '..G......G....'],
  both: ['..G.......G...', '.GG.......GG..', 'GGGGGGGGGGGGG.', 'GGGGGGGGGGGGG.', 'GGGGGGGGGGGGG.', '.GG.......GG..', '..G.......G...'],
};

/** A wooden signpost with an arrow along the route, and a lantern. */
function paintStart(art: Art, sign: Look['sign']): void {
  const floor = art.height;
  art.rect(8, 12, 4, floor - 12, P.wood1);
  art.rect(8, 12, 1, floor - 12, P.wood2);
  art.rect(11, 12, 1, floor - 12, P.wood0);
  // The board ends in a point if the way leads there.
  for (let y = 0; y < 15; y++) {
    const tip = sign === 'right' ? 7 - Math.abs(y - 7) : 0;
    for (let x = 2; x < 29 + tip; x++) {
      const grain = (y === 5 || y === 10) && x % 9 !== 4;
      art.dot(x, 4 + y, y === 0 ? P.wood4 : y > 12 ? P.wood1 : grain ? P.wood2 : P.wood3);
    }
  }
  const arrow = ARROWS[sign];
  art.rows(arrow.map((row) => row.replaceAll('G', 'S')), { S: P.wood0 }, 10, 9);
  art.rows(arrow, { G: P.leaf1 }, 10, 8);
  for (const [x, y] of [[4, 6], [4, 16]] as const) art.dot(x, y, P.wood0);
  art.outline(P.ink);
}

/** A stone gate under a chequered banner, with golden light inside. */
function paintFinish(art: Art): void {
  const { width, height } = art;
  for (let y = 18; y < height; y++) {
    for (let x = 6; x < width - 6; x++) {
      if (dither(x, y, 0.25 + (y / height) * 0.5)) art.dot(x, y, P.ember4, 0.65);
    }
  }
  for (const x of [1, width - 7]) {
    for (let y = 6; y < height; y++) {
      const isJoint = (y - 6) % 7 === 6;
      art.rect(x, y, 6, 1, isJoint ? P.stone0 : P.stone2);
      if (isJoint) continue;
      art.dot(x, y, P.stone3);
      art.dot(x + 1, y, (y - 6) % 7 === 0 ? P.stone4 : P.stone3);
      art.dot(x + 5, y, P.stone1);
    }
    art.rect(x - 1, 4, 8, 3, P.gold);
    art.rect(x - 1, 6, 8, 1, P.wood2);
  }
  const square = 4;
  for (let y = 0; y < square * 3; y++) {
    for (let x = 4; x < width - 4; x++) {
      const isDark = (Math.floor((x - 4) / square) + Math.floor(y / square)) % 2 === 0;
      art.dot(x, y + 6, isDark ? P.ink : y > 9 ? P.stone3 : P.white);
    }
  }
  art.rect(4, 4, width - 8, 2, P.gold);
  art.rect(4, 18, width - 8, 1, P.wood2);
  for (const x of [0, width - 1]) for (let y = 4; y < height; y++) art.dot(x, y, P.ink);
  art.rect(0, 3, width, 1, P.ink);
}

function paintFlag(art: Art, frame: number): void {
  art.rect(1, 0, 1, 12, P.wood4);
  for (let x = 2; x < 12; x++) {
    const wave = Math.round(Math.sin(x / 2 - (frame / FLAG_FRAMES) * Math.PI * 2));
    const half = Math.max(0, 3 - Math.floor((x - 2) / 4));
    for (let dy = -half; dy <= half; dy++) art.dot(x, 4 + wave + dy, dy < 0 ? P.leaf3 : P.leaf2);
  }
  art.outline(P.ink);
}

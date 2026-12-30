import { clearTape, crayon, disc, handCut, line, paper, randomFrom, star, type Ctx, type Point } from './paper.ts';

/** The back of the stage: pale, so that everything Players have to see stands out from it. */
export function drawScenery(ctx: Ctx, width: number, height: number): void {
  paper(ctx, [[-8, -8], [width + 8, -8], [width + 8, height + 8], [-8, height + 8]], { fill: '#cde8ee', rimWidth: 0, light: 0.03, grain: 0.7 });
  sun(ctx, 1190, 118);
  hills(ctx, width, height, { fill: '#bfdcd9', y: 470, high: 90, long: 520, shift: 0.4 });
  hills(ctx, width, height, { fill: '#b3d5c6', y: 590, high: 70, long: 390, shift: 2.1, trees: '#a6cbb9' });
  hills(ctx, width, height, { fill: '#c5dcae', y: 700, high: 50, long: 470, shift: 4.4, trees: '#b2ce9b' });
  cloud(ctx, 190, 120, 1.25);
  cloud(ctx, 560, 205, 0.8);
  cloud(ctx, 960, 90, 1);
  cloud(ctx, 1400, 250, 0.9);
}

function sun(ctx: Ctx, x: number, y: number): void {
  paper(ctx, star(x, y, 18, 58, 86), { fill: '#f6e6b4', rim: '#fdf5da', rimWidth: 2, shadow: 5 });
  paper(ctx, handCut(disc(x, y, 49, 49, 30), 3, 1), { fill: '#f9dc94', rim: '#fdf5da', rimWidth: 2.5, shadow: 4 });
  const spiral = Array.from({ length: 60 }, (_, i): Point => [x + Math.cos(i * 0.32) * i * 0.56, y + Math.sin(i * 0.32) * i * 0.56]);
  crayon(ctx, spiral, '#efc979', 2.6, 8);
}

function hills(
  ctx: Ctx,
  width: number,
  height: number,
  { fill, y, high, long, shift, trees }: { fill: string; y: number; high: number; long: number; shift: number; trees?: string },
): void {
  const random = randomFrom(y);
  const at = (x: number) => y - (Math.sin((x / long) * Math.PI * 2 + shift) + Math.sin((x / long) * 4.1 + shift * 2) * 0.4) * high * 0.5;
  if (trees) {
    for (let x = 40; x < width; x += 90 + random() * 150) tree(ctx, x, at(x) + 12, 0.8 + random() * 0.5, trees, random() > 0.5);
  }
  const crest: Point[] = [];
  for (let x = -8; x <= width + 8; x += 16) crest.push([x, at(x) + random() * 1.6]);
  paper(ctx, [...crest, [width + 8, height + 8], [-8, height + 8]], { fill, rim: '#eaf3e4', rimWidth: 2.4, shadow: 7, light: 0.04 });
  // A running stitch along the edge.
  line(ctx, crest.map(([x, y]): Point => [x, y + 11]), 'rgb(255 255 255 / 55%)', 1.8, [9, 9]);
}

function tree(ctx: Ctx, x: number, y: number, size: number, fill: string, isRound: boolean): void {
  paper(ctx, [[x - 4 * size, y - 40 * size], [x + 4 * size, y - 40 * size], [x + 5 * size, y + 6], [x - 5 * size, y + 6]], { fill: '#c9bfa3', rimWidth: 1, rim: '#e8e2cd' });
  const options = { fill, rim: '#e3f0de', rimWidth: 1.8, shadow: 4 };
  if (isRound) paper(ctx, handCut(disc(x, y - 58 * size, 26 * size, 32 * size, 14), x, 2, 8), options);
  else for (const [up, half] of [[24, 28], [46, 22], [66, 16]] as const) {
    paper(ctx, [[x, y - (up + 36) * size], [x + half * size, y - up * size], [x - half * size, y - up * size]], options);
  }
}

/** Hangs from the top of the stage on a thread. */
function cloud(ctx: Ctx, x: number, y: number, size: number): void {
  for (const side of [-40, 36]) line(ctx, [[x + side * size, -6], [x + side * size, y]], 'rgb(120 140 145 / 45%)', 1.1);
  const puffs = [[-58, 8, 24], [-24, -10, 34], [20, -6, 30], [54, 10, 22]] as const;
  // The union of the puffs, seen from the middle, with a flat bottom.
  const shape = Array.from({ length: 48 }, (_, i): Point => {
    const angle = (i / 48) * 2 * Math.PI;
    let reach = 0;
    for (let r = 0; r < 90; r++) {
      const [px, py] = [Math.cos(angle) * r, Math.sin(angle) * r];
      if (puffs.some(([cx, cy, radius]) => Math.hypot(px - cx, py - cy) < radius) || (Math.abs(px) < 60 && py > 0 && py < 24)) reach = r;
    }
    return [x + Math.cos(angle) * reach * size, y + Math.min(20, Math.sin(angle) * reach) * size];
  });
  paper(ctx, shape, { fill: '#f3f9f8', rim: '#ffffff', rimWidth: 2.4, shadow: 7, light: 0.03, grain: 0.7 });
  for (const side of [-40, 36]) clearTape(ctx, x + side * size, y - 6 * size, 22, 9, side / 200);
}

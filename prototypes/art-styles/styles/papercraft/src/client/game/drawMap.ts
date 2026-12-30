import type Phaser from 'phaser';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { CELL_SIZE } from './cells.ts';
import { bake, clearTape, crayon, handCut, image, line, paper, pin, randomFrom, rect, rounded, star, type Ctx, type Point } from './paper.ts';
import { drawScenery } from './scenery.ts';
import { showWholeMap } from './sharpness.ts';

const GRASS = ['#4f9e4a', '#63b356'] as const;

/** Pixels at the bottom of the Map that the pit can reach. */
const PIT_HEIGHT = 80;

/** Draws everything that never changes: the scenery, the pit, the start, the finish and the terrain. */
export function drawMap(scene: Phaser.Scene, map: GameMap): void {
  const [width, height] = [map.width * CELL_SIZE, map.height * CELL_SIZE];
  showWholeMap(scene, width, height);
  const onStage = (ctx: Ctx) => {
    drawStart(ctx, map);
    drawFinish(ctx, map);
    drawTerrain(ctx, map);
  };
  // One picture for everything, because large ones laid over each other are slow to draw.
  const stage = (ctx: Ctx) => {
    drawScenery(ctx, width, height);
    onStage(ctx);
  };
  image(scene, bake(scene, 'stage', width, height, stage, false));
  drawPit(scene, width, height);
  // The terrain again where the pit would cover it.
  const front = (ctx: Ctx) => {
    ctx.translate(0, PIT_HEIGHT - height);
    onStage(ctx);
  };
  image(scene, bake(scene, 'front', width, PIT_HEIGHT, front, false)).setY(height - PIT_HEIGHT);
}

/** Three sheets of torn purple paper that rock like the sea in a puppet theatre. */
function drawPit(scene: Phaser.Scene, width: number, height: number): void {
  const margin = 24;
  [
    { fill: '#b98ad0', top: 58, long: 74, high: 9 },
    { fill: '#8f55b3', top: 40, long: 58, high: 9 },
    { fill: '#643089', top: 22, long: 66, high: 7 },
  ].forEach(({ fill, top, long, high }, index) => {
    const key = bake(
      scene,
      `wave-${index}`,
      width + 2 * margin,
      PIT_HEIGHT,
      (ctx) => {
        const random = randomFrom(index + 5);
        const right = width + 2 * margin;
        const crest: Point[] = [];
        for (let x = 0; x <= right; x += 4) {
          // Pointed at the top and round below, with the ragged edge of torn paper.
          const wave = Math.abs(Math.sin((x / long) * Math.PI + index));
          crest.push([x, PIT_HEIGHT - top - high + wave * high * 1.6 + random() * 1.8]);
        }
        paper(ctx, [...crest, [right, 86], [0, 86]], { fill, rim: '#f3e2f7', rimWidth: 2.4, shadow: 4, light: 0.05 });
        const swirls = crest.filter((_, i) => i % 23 === 8);
        for (const [x, y] of swirls) crayon(ctx, [[x - 9, y + 13], [x - 3, y + 10], [x + 4, y + 13], [x + 10, y + 11]], '#e9cdf2', 1.4, x);
      },
      false,
    );
    const sheet = image(scene, key).setPosition(-margin, height - PIT_HEIGHT);
    scene.tweens.add({
      targets: sheet,
      x: -margin + (index % 2 === 0 ? 14 : -14),
      y: height - PIT_HEIGHT + 3,
      ease: 'Sine.easeInOut',
      duration: 2600 + index * 500,
      yoyo: true,
      repeat: -1,
    });
  });
}

function drawStart(ctx: Ctx, { start }: GameMap): void {
  const [x, floor] = [(start.x + 0.4) * CELL_SIZE, (start.y + start.height) * CELL_SIZE];
  // A lolly stick with a paper arrow.
  paper(ctx, rounded(x - 4, floor - 74, 8, 80, 4), { fill: '#e6b974', shadow: 3, rim: '#fbe6bd', rimWidth: 1.2 });
  const arrow: Point[] = [[x - 12, floor - 80], [x + 40, floor - 80], [x + 60, floor - 63], [x + 40, floor - 46], [x - 12, floor - 46], [x - 5, floor - 63]];
  paper(ctx, handCut(arrow, 2, 1), { fill: '#3fae62', shadow: 4, rimWidth: 2.2 });
  paper(ctx, [[x + 3, floor - 67], [x + 25, floor - 67], [x + 25, floor - 74], [x + 44, floor - 63], [x + 25, floor - 52], [x + 25, floor - 59], [x + 3, floor - 59]], { fill: '#fffaf0', shadow: 1.2, rimWidth: 0 });
}

function drawFinish(ctx: Ctx, { finish }: GameMap): void {
  const [left, right] = [finish.x * CELL_SIZE, (finish.x + finish.width) * CELL_SIZE];
  const [top, floor] = [finish.y * CELL_SIZE, (finish.y + finish.height) * CELL_SIZE];
  // A gate with an open curtain of tissue paper.
  ctx.fillStyle = 'rgb(255 250 235 / 62%)';
  ctx.fillRect(left, top, right - left, floor - top);
  for (let x = left + 6; x < right; x += 9) line(ctx, [[x, top + 30], [x, floor - 1]], 'rgb(214 164 60 / 38%)', 1.4, [4, 6]);
  for (const x of [left, right]) {
    paper(ctx, rounded(x - 4, top - 14, 8, floor - top + 18, 4), { fill: '#e6b974', shadow: 3, rim: '#fbe6bd', rimWidth: 1.2 });
  }
  const square = (right - left + 12) / 7;
  paper(ctx, handCut(rect(left - 6, top - 6, right - left + 12, 3 * square), 6, 0.8), {
    fill: '#fffdf4',
    shadow: 4,
    rimWidth: 1.4,
    inside() {
      ctx.fillStyle = '#39324a';
      for (let row = 0; row < 3; row++) {
        for (let column = row % 2; column < 7; column += 2) ctx.fillRect(left - 6 + column * square, top - 6 + row * square, square, square);
      }
    },
  });
  pin(ctx, left, top - 1, 3.6);
  pin(ctx, right, top - 1, 3.6);
  for (const x of [left, right]) paper(ctx, star(x, top - 18, 5, 5, 11), { fill: '#ffcf3f', shadow: 2, rimWidth: 1.4 });
}

// ---------------------------------------------------------------- Terrain

/** Layers of corrugated cardboard, with grass of green paper glued on. */
function drawTerrain(ctx: Ctx, map: GameMap): void {
  const cells = new Set(map.terrain.flatMap(({ x, y, width }) => Array.from({ length: width }, (_, i) => `${x + i},${y}`)));
  const covered = (x: number, y: number) => cells.has(`${x},${y}`);

  outlines(cells).forEach((shape, index) => {
    // The Map ends in the middle of the cardboard, so no edge is cut there.
    const [right, bottom] = [map.width * CELL_SIZE, map.height * CELL_SIZE];
    const beyond = shape.map(([x, y]): Point => [x === 0 ? -8 : x === right ? right + 8 : x, y === bottom ? bottom + 8 : y]);
    paper(ctx, handCut(beyond, index + 50, 1.1, 17), {
      fill: '#c08a56',
      rim: '#f2d9ae',
      rimWidth: 2.2,
      shadow: 5,
      light: 0.1,
      inside: () => corrugation(ctx, shape),
    });
  });

  // Every stretch of ground that is open above.
  for (const { x, y, width } of map.terrain) {
    let from: number | undefined;
    for (let cell = x; cell <= x + width; cell++) {
      const isOpen = cell < x + width && !covered(cell, y - 1);
      if (isOpen) from ??= cell;
      else if (from !== undefined) {
        grass(ctx, from * CELL_SIZE, cell * CELL_SIZE, y * CELL_SIZE, from + y * 50);
        from = undefined;
      }
    }
  }

  // What holds the larger boxes together.
  for (const [x, y, angle] of [[5.2, 22.4, 0.5], [42.6, 23.2, -0.4], [25.6, 24.3, 0.35]] as const) {
    clearTape(ctx, x * CELL_SIZE, y * CELL_SIZE, 58, 17, angle);
  }
  heart(ctx, 2.4 * CELL_SIZE, 23.6 * CELL_SIZE);
  crayon(ctx, [[45.2, 22], [45.7, 21.2], [46.2, 22], [45, 21.5], [46.4, 21.5], [45.2, 22]].map(([x, y]): Point => [x! * CELL_SIZE, y! * CELL_SIZE]), '#8a5a32', 2, 4);
}

/** The wavy layer inside of cardboard, seen from the side, below every second row of cells. */
function corrugation(ctx: Ctx, shape: readonly Point[]): void {
  const [xs, ys] = [shape.map(([x]) => x), shape.map(([, y]) => y)];
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  for (let y = top + 21, layer = 0; y < bottom; y += 2 * CELL_SIZE, layer++) {
    ctx.fillStyle = 'rgb(112 68 34 / 42%)';
    ctx.fillRect(left - 8, y - 5, right - left + 16, 10);
    const wave: Point[] = [];
    for (let x = left - 8; x <= right + 8; x += 1.5) wave.push([x, y + Math.sin(x * 0.62 + layer) * 3.6]);
    line(ctx, wave, '#e0b47e', 1.7);
    for (const edge of [-5, 5]) line(ctx, [[left - 8, y + edge], [right + 8, y + edge]], '#e3bb88', 1.5);
  }
}

/** A strip of green paper with a fringe, whose upper edge is exactly where Players stand. */
function grass(ctx: Ctx, left: number, right: number, y: number, seed: number): void {
  GRASS.forEach((fill, layer) => {
    const random = randomFrom(seed * 3 + layer);
    const deep = layer === 0 ? 14 : 9;
    const fringe: Point[] = [];
    for (let x = right; x > left + 2; ) {
      const width = Math.min(4 + random() * 4, x - left);
      fringe.push([x - 0.4, y + deep * 0.55], [x - width / 2, y + deep - random() * 3.5], [x - width + 0.4, y + deep * 0.55]);
      x -= width;
    }
    paper(ctx, [[left, y], [right, y], ...fringe], { fill, rim: layer === 0 ? '#2f7a3a' : '#c9ecae', rimWidth: layer === 0 ? 0 : 1.1, shadow: 1.6, light: 0 });
  });
}

function heart(ctx: Ctx, x: number, y: number): void {
  crayon(ctx, [[x, y + 9], [x - 9, y - 1], [x - 8, y - 7], [x - 3, y - 8], [x, y - 3], [x + 3, y - 8], [x + 8, y - 7], [x + 9, y - 1], [x, y + 9]], '#8a5a32', 2, 9);
}

/** The outlines around cells that touch, clockwise, in pixels. */
function outlines(cells: ReadonlySet<string>): Point[][] {
  const next = new Map<string, Point>();
  const has = (x: number, y: number) => cells.has(`${x},${y}`);
  for (const cell of cells) {
    const [x, y] = cell.split(',').map(Number) as [number, number];
    if (!has(x, y - 1)) next.set(`${x},${y}`, [x + 1, y]);
    if (!has(x + 1, y)) next.set(`${x + 1},${y}`, [x + 1, y + 1]);
    if (!has(x, y + 1)) next.set(`${x + 1},${y + 1}`, [x, y + 1]);
    if (!has(x - 1, y)) next.set(`${x},${y + 1}`, [x, y]);
  }
  const shapes: Point[][] = [];
  while (next.size > 0) {
    const shape: Point[] = [];
    let key = next.keys().next().value!;
    for (let to = next.get(key); to; to = next.get(key)) {
      next.delete(key);
      key = to.join();
      shape.push(to);
    }
    // Only the corners.
    const isCorner = (index: number) => {
      const [a, b, c] = [shape.at(index - 1)!, shape[index]!, shape[(index + 1) % shape.length]!];
      return !((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1]));
    };
    shapes.push(shape.filter((_, i) => isCorner(i)).map(([x, y]): Point => [x * CELL_SIZE, y * CELL_SIZE]));
  }
  return shapes;
}

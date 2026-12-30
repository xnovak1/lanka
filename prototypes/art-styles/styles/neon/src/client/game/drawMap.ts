import Phaser from 'phaser';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { CELL_SIZE, RENDER_SCALE } from './cells.ts';
import { dice, drawCity } from './drawCity.ts';
import { bake, clip, css, light, mix, tube } from './neon.ts';

/** The edge of everything that Players can stand on. */
const EDGE = 0x5ff0dc;
const START = 0x49f58c;
const FINISH = 0xfff0c2;
const VOLT = 0x5c86ff;

const ARC_WIDTH = 256;
const ARC_HEIGHT = 56;
const ARC_FRAMES = 4;
const ARC_MS = 90;

const FULL = { pad: 0, resolution: RENDER_SCALE };

/** Draws everything but Items and Players: the city, the pit, the start, the finish and the terrain. */
export function drawMap(scene: Phaser.Scene, map: GameMap): void {
  const [width, height] = [map.width * CELL_SIZE, map.height * CELL_SIZE];
  scene.cameras.main.setZoom(RENDER_SCALE).centerOn(width / 2, height / 2);
  const cover = (key: string, paint: (ctx: CanvasRenderingContext2D) => void) =>
    scene.add
      .image(0, 0, bake(scene, key, width, height, paint, FULL))
      .setOrigin(0)
      .setScale(1 / RENDER_SCALE);

  cover('city', (ctx) => {
    drawCity(ctx, width, height);
    paintCables(ctx, map);
    paintPit(ctx, width, height);
  });
  const rain = addRain(scene, width, height);
  const arcs = addArcs(scene, width, height);
  cover('terrain', (ctx) => {
    paintTerrain(ctx, map);
    paintStart(ctx, map);
    paintFinish(ctx, map);
  });

  let frame = -1;
  const animate = (time: number) => {
    rain.setTilePosition(-time * 0.09, -time * 0.62);
    const next = Math.floor(time / ARC_MS);
    if (next === frame) return;
    frame = next;
    arcs.forEach((arc, index) => {
      // Every arc jumps in its own rhythm, and is sometimes out.
      const turn = (next * 7 + index * 5 + ((next * index) % 3)) % (ARC_FRAMES + 2);
      arc.setVisible(turn < ARC_FRAMES).setTexture(`arc-${turn % ARC_FRAMES}`);
    });
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, animate);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, animate));
}

function addRain(scene: Phaser.Scene, width: number, height: number): Phaser.GameObjects.TileSprite {
  const size = 256;
  bake(
    scene,
    'rain',
    size,
    size,
    (ctx) => {
      ctx.lineWidth = 1;
      for (let i = 0; i < 26; i++) {
        const [x, y, length] = [(i * 97) % 240, (i * 61) % 226, 12 + ((i * 7) % 16)];
        ctx.strokeStyle = css(0xb8e4ee, 0.1 + ((i * 5) % 7) * 0.025);
        ctx.beginPath();
        ctx.moveTo(x + length * 0.145, y);
        ctx.lineTo(x, y + length);
        ctx.stroke();
      }
    },
    { pad: 0, resolution: 1 },
  );
  return scene.add.tileSprite(0, 0, width, height, 'rain').setOrigin(0);
}

function addArcs(scene: Phaser.Scene, width: number, height: number): Phaser.GameObjects.Image[] {
  for (let frame = 0; frame < ARC_FRAMES; frame++) {
    bake(
      scene,
      `arc-${frame}`,
      ARC_WIDTH,
      ARC_HEIGHT,
      (ctx) => {
        for (const [seed, power, thickness] of [
          [101, 1, 1.8],
          [977, 0.5, 1.1],
        ] as const) {
          const random = dice(seed + frame * 7919);
          const path = new Path2D();
          let y = 34;
          for (let i = 0; i <= 26; i++) {
            const along = i / 26;
            // Pulled back to the middle, and to the insulators at both ends.
            y += (random() - 0.5) * 24 + (34 - y) * 0.35;
            path.lineTo(12 + along * (ARC_WIDTH - 24), 34 + (y - 34) * Math.min(1, 6 * along, 6 * (1 - along)));
          }
          tube(ctx, VOLT, path, { width: thickness, glow: 8, power });
        }
      },
      { pad: 0, resolution: RENDER_SCALE },
    );
  }
  return Array.from({ length: Math.ceil(width / ARC_WIDTH) }, (_, index) =>
    scene.add
      .image(index * ARC_WIDTH, height - ARC_HEIGHT, 'arc-0')
      .setOrigin(0)
      .setScale(1 / RENDER_SCALE)
      .setBlendMode(Phaser.BlendModes.ADD),
  );
}

/** Water under power, between insulators. */
function paintPit(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const top = height - 1.1 * CELL_SIZE;
  const air = ctx.createLinearGradient(0, top - 130, 0, top);
  air.addColorStop(0, css(VOLT, 0));
  air.addColorStop(1, css(VOLT, 0.38));
  ctx.fillStyle = air;
  ctx.fillRect(0, top - 130, width, 130);
  const water = ctx.createLinearGradient(0, top, 0, height);
  water.addColorStop(0, css(0x3a5fe8));
  water.addColorStop(0.25, css(0x1c328f));
  water.addColorStop(1, css(0x0a1446));
  ctx.fillStyle = water;
  ctx.fillRect(0, top, width, height - top);
  tube(ctx, VOLT, `M0 ${top}H${width}`, { width: 2.5, glow: 12 });
  ctx.fillStyle = css(0xa9c0ff, 0.35);
  for (let i = 0; i < 70; i++) {
    ctx.fillRect((i * 173) % width, top + 7 + ((i * 11) % 24), 10 + ((i * 13) % 26), 1.2);
  }
  for (let x = ARC_WIDTH; x < width; x += ARC_WIDTH) {
    for (let ring = 0; ring < 4; ring++) {
      ctx.fillStyle = css(ring % 2 === 0 ? 0xdfe8ff : 0x7488b8);
      ctx.beginPath();
      ctx.roundRect(x - 8 + ring, height - 14 - ring * 6, 16 - 2 * ring, 5, 2);
      ctx.fill();
    }
  }
}

/** Blocks that stand on nothing hang from cables. */
function paintCables(ctx: CanvasRenderingContext2D, { terrain, height }: GameMap): void {
  const isIn = (x: number, y: number) =>
    terrain.some((box) => x >= box.x && x < box.x + box.width && y === box.y);
  ctx.lineWidth = 1.5;
  for (const { x, y, width } of terrain) {
    if (isIn(x, height - 1) || isIn(x, y - 1) || isIn(x + width - 1, y - 1)) continue;
    for (const [at, lean] of [
      [x + 0.35, -26],
      [x + width - 0.35, 26],
    ] as const) {
      const [left, bottom] = [at * CELL_SIZE, y * CELL_SIZE];
      const fade = ctx.createLinearGradient(0, Math.max(0, bottom - 190), 0, bottom);
      fade.addColorStop(0, css(0x4a7080, 0.07));
      fade.addColorStop(1, css(0x4a7080, 0.6));
      ctx.strokeStyle = fade;
      ctx.beginPath();
      ctx.moveTo(left, bottom);
      ctx.lineTo(left + lean * (bottom / 500), -4);
      ctx.stroke();
    }
  }
}

/** Dark glass buildings, with a tube along everything that can be stood on. */
function paintTerrain(ctx: CanvasRenderingContext2D, { terrain, width, height }: GameMap): void {
  const covered = (x: number, y: number) =>
    terrain.some((box) => x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height);

  const top = (x: number, y: number) => {
    let first = y;
    while (covered(x, first - 1)) first--;
    return first;
  };
  /** Cells below the light. Whatever is beside a lit cell gets some of its light. */
  const depthAt = (x: number, y: number) =>
    Math.min(...[x - 1, x, x + 1].filter((at) => covered(at, y)).map((at) => y - top(at, y)));
  const cells: [number, number][] = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (covered(x, y)) cells.push([x, y]);

  // Glass that is lit by the tube above it, and darker further down.
  for (const [x, y] of cells) {
    const [left, up] = [x * CELL_SIZE, y * CELL_SIZE];
    const depth = depthAt(x, y);
    const shade = (below: number) => css(mix(0x1b4551, 0x0a1a26, Math.min(1, below / 2.2)));
    const fill = ctx.createLinearGradient(0, up, 0, up + CELL_SIZE);
    fill.addColorStop(0, shade(depth));
    fill.addColorStop(1, shade(depth + 1));
    ctx.fillStyle = fill;
    ctx.fillRect(left, up, CELL_SIZE, CELL_SIZE);
  }
  // Panes, with somebody at home in a few of them.
  for (const [x, y] of cells) {
    const [left, up] = [x * CELL_SIZE, y * CELL_SIZE];
    const depth = depthAt(x, y);
    if (depth === 0) {
      ctx.fillStyle = css(0x9ff5ea, 0.07);
      ctx.beginPath();
      ctx.moveTo(left + 14, up + 4);
      ctx.lineTo(left + 23, up + 4);
      ctx.lineTo(left + 13, up + CELL_SIZE - 3);
      ctx.lineTo(left + 4, up + CELL_SIZE - 3);
      ctx.fill();
      continue;
    }
    const isLit = (x * 31 + y * 17 + x * y) % 13 === 0;
    ctx.fillStyle = isLit ? css(0xe8a955, 0.32) : css(0x2a5564, 0.22);
    ctx.fillRect(left + 6, up + 5, 8.5, 20);
    ctx.fillRect(left + 17.5, up + 5, 8.5, 20);
    if (isLit) light(ctx, 0xe8a955, left + 16, up + 15, 26, 0.12);
  }
  // Walls and undersides: thin, but clear enough to slide down.
  const rim = new Path2D();
  for (const [x, y] of cells) {
    const [left, up, right, down] = [x * CELL_SIZE, y * CELL_SIZE, (x + 1) * CELL_SIZE, (y + 1) * CELL_SIZE];
    const side = (at: number) => {
      rim.moveTo(at, up);
      rim.lineTo(at, down);
    };
    if (!covered(x - 1, y) && x > 0) side(left + 1);
    if (!covered(x + 1, y) && x < width - 1) side(right - 1);
    if (!covered(x, y + 1) && y < height - 1) {
      rim.moveTo(left, down - 1);
      rim.lineTo(right, down - 1);
    }
  }
  ctx.strokeStyle = css(0x3f9c9c);
  ctx.lineWidth = 2;
  ctx.stroke(rim);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!covered(x, y) || covered(x, y - 1)) continue;
      const first = x;
      while (covered(x + 1, y) && !covered(x + 1, y - 1)) x++;
      const [from, to, at] = [first * CELL_SIZE + 3, (x + 1) * CELL_SIZE - 3, y * CELL_SIZE + 2];
      tube(ctx, EDGE, `M${from} ${at}H${to}`, { width: 3.6, glow: 10 });
      for (let cell = first; cell <= x; cell += 4) clip(ctx, cell * CELL_SIZE + 10, at + 0.5, 3, 5);
    }
  }
}

/** A sign with an arrow, on a post. */
function paintStart(ctx: CanvasRenderingContext2D, { start }: GameMap): void {
  const [x, floor] = [(start.x + 0.4) * CELL_SIZE, (start.y + start.height) * CELL_SIZE];
  light(ctx, START, x + 24, floor - 62, 110, 0.2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, floor, x + 200, 70);
  ctx.clip();
  light(ctx, START, x + 24, floor, 90, 0.35);
  ctx.restore();
  ctx.fillStyle = css(0x23404c);
  ctx.fillRect(x - 2, floor - 44, 5, 44);
  ctx.fillRect(x + 42, floor - 44, 5, 44);
  ctx.fillStyle = css(0x06141a);
  ctx.beginPath();
  ctx.roundRect(x - 10, floor - 86, 68, 44, 8);
  ctx.fill();
  tube(ctx, START, new Path2D(`M${x - 2} ${floor - 83}H${x + 50}q5 0 5 5v28q0 5 -5 5H${x - 2}q-5 0 -5 -5v-28q0 -5 5 -5`), {
    width: 1.8,
    glow: 5,
    power: 0.7,
  });
  tube(ctx, START, `M${x + 3} ${floor - 64}H${x + 40}M${x + 30} ${floor - 75}L${x + 42} ${floor - 64}L${x + 30} ${floor - 53}`, {
    width: 4.5,
    glow: 10,
  });
}

/** A gate with lamps in a chequered pattern, and light falling from it. */
function paintFinish(ctx: CanvasRenderingContext2D, { finish }: GameMap): void {
  const [left, right] = [finish.x * CELL_SIZE, (finish.x + finish.width) * CELL_SIZE];
  const [top, floor] = [finish.y * CELL_SIZE, (finish.y + finish.height) * CELL_SIZE];
  const middle = (left + right) / 2;
  light(ctx, FINISH, middle, top + 20, 150, 0.22);
  const beam = ctx.createLinearGradient(0, top, 0, floor);
  beam.addColorStop(0, css(FINISH, 0.42));
  beam.addColorStop(1, css(FINISH, 0.12));
  ctx.fillStyle = beam;
  ctx.fillRect(left, top, right - left, floor - top);
  ctx.save();
  ctx.beginPath();
  ctx.rect(left - 90, floor, right - left + 180, 60);
  ctx.clip();
  light(ctx, FINISH, middle, floor, 90, 0.5);
  ctx.restore();

  const square = (right - left) / 6;
  ctx.fillStyle = css(0x0a1218);
  ctx.fillRect(left - 4, top - 4, right - left + 8, 3 * square + 8);
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 6; column++) {
      if ((row + column) % 2 === 0) continue;
      ctx.save();
      ctx.shadowColor = css(FINISH);
      ctx.shadowBlur = 5 * RENDER_SCALE;
      ctx.fillStyle = css(0xfffbee);
      ctx.fillRect(left + column * square + 0.8, top + row * square + 0.8, square - 1.6, square - 1.6);
      ctx.restore();
    }
  }
  const gold = 0xffc94a;
  tube(ctx, gold, `M${left} ${floor - 2}V${top - 2}Q${left} ${top - 10} ${left + 8} ${top - 10}H${right - 8}Q${right} ${top - 10} ${right} ${top - 2}V${floor - 2}`, {
    width: 3.6,
    glow: 10,
  });
  for (const x of [left, right]) for (const y of [top + 44, floor - 8]) clip(ctx, x, y, 7, 4);
}

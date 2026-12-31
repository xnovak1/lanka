import type { Scenery } from '../../../shared/protocol.ts';
import { type Art, chance, dither } from '../pixels/Art.ts';
import { paintBands, paintCloud, paintDisc } from '../pixels/scenery.ts';

type Point = readonly [x: number, y: number];

/** Inside a volcano: hot below and dark above, with the sky in the crater and lava running down far away. */
export function paintVolcano(art: Art): void {
  paintBands(art, [0x35203f, 0x3d2241, 0x482542, 0x552a42, 0x653142]);
  // The crater, with rays of light.
  art.fill((x, y) => (Math.hypot((x - 392) / 1.9, y + 8) < 84 ? 0x6d4a66 : undefined));
  art.fill((x, y) => (Math.hypot((x - 392) / 1.9, y + 14) < 70 ? 0x8d6779 : undefined));
  const columns = [[250, 26], [330, 16], [470, 20], [560, 30]] as const;
  art.fill((x, y) => {
    if (y < 110 + Math.sin(x / 9) * 5) return undefined;
    return columns.some(([middle, half]) => Math.abs(x - middle) < half + Math.sin(y / 23 + middle) * 5) ? 0x3a2140 : undefined;
  });
  for (const [middle, top] of [[290, 150], [510, 128], [612, 210]] as const) {
    art.fill((x, y) => (y > top && Math.abs(x - middle - Math.sin(y / 21) * 2) < 3 + (y - top) / 70 ? 0x8a4042 : undefined));
  }
}

/** Deep underground: beams that hold up the ceiling, and the light of a few lanterns. */
export function paintMine(art: Art): void {
  paintBands(art, [0x272040, 0x2b2344, 0x2f2647, 0x33294a]);
  art.fill((x, y) => (chance(x >> 3, y >> 2, 4) < 0.05 ? 0x382d50 : undefined));
  const lanterns: readonly Point[] = [[150, 96], [430, 70], [610, 196], [200, 186], [380, 312], [90, 340]];
  for (const [middleX, middleY] of lanterns) {
    for (const [radius, share] of [[46, 0.3], [30, 0.6], [16, 1]] as const) {
      art.fill((x, y) => (Math.hypot(x - middleX, y - middleY) < radius && dither(x, y, share) ? 0x574052 : undefined));
    }
  }
  for (let left = 60; left < art.width; left += 168) {
    art.rect(left, 0, 9, art.height, 0x433250);
    art.rect(left, 0, 2, art.height, 0x503c58);
    for (let y = 78; y < art.height; y += 80) {
      art.rect(left - 24, y, 57, 6, 0x433250);
      for (let i = 0; i < 16; i++) for (const x of [left - 1 - i, left + 9 + i]) art.rect(x, y + 20 - i, 1, 4, 0x433250);
    }
  }
  for (const [x, y] of lanterns) {
    art.rect(x - 2, y - 4, 5, 7, 0xa8824f);
    art.rect(x - 1, y - 3, 3, 5, 0xd9b36a);
    art.rect(x, y - 10, 1, 6, 0x433250);
  }
}

const SKIES: Record<Scenery, { bands: readonly number[]; far: number; near: number; cloud: number; light: number }> = {
  day: { bands: [0x6fb1dc, 0x82bee2, 0x97cce8, 0xadd9ee, 0xc5e6f3], far: 0x9ccbe2, near: 0x8abfdb, cloud: 0xdff0f7, light: 0xf6f3d2 },
  dusk: { bands: [0x43356f, 0x5b417d, 0x7a5088, 0x9b628e, 0xbd7a92], far: 0x8d5c8d, near: 0x704b83, cloud: 0xc08a9d, light: 0xe9b58f },
  night: { bands: [0x182145, 0x1d284f, 0x243159, 0x2c3b65, 0x364772], far: 0x2f3f6b, near: 0x27355f, cloud: 0x43547f, light: 0x7484b0 },
};

/** Nothing but sky, with clouds at every height and more islands far away. */
export function paintSkyIslands(art: Art, scenery: Scenery): void {
  const { bands, far, near, cloud, light } = SKIES[scenery];
  paintBands(art, bands);
  if (scenery === 'night') for (let i = 0; i < 60; i++) art.dot(Math.floor(chance(i, 1) * art.width), Math.floor(chance(i, 2) * 300), light);
  paintDisc(art, 640, 66, 26, light);
  for (const [x, y, size] of [[110, 70, 1.1], [330, 48, 0.7], [560, 150, 0.8], [230, 190, 0.9], [706, 236, 1], [60, 286, 0.8]] as const) {
    paintCloud(art, x, y, size, cloud);
  }
  for (const [middle, top, half, color] of [[196, 128, 34, far], [500, 96, 24, far], [676, 170, 40, far], [380, 250, 50, near], [90, 226, 28, near]] as const) {
    art.fill((x, y) => {
      const down = y - top;
      const width = half - (down < 4 ? 0 : down * 0.9 + Math.sin(x / 4) * 3);
      return down >= 0 && Math.abs(x - middle) < width ? color : undefined;
    });
  }
  for (const [x, y, size] of [[150, 392, 1.7], [330, 404, 2], [520, 396, 1.8], [700, 402, 1.9], [20, 404, 1.6]] as const) paintCloud(art, x, y, size, cloud);
}

const CANYONS: Record<Scenery, { bands: readonly number[]; far: number; near: number; light: number }> = {
  day: { bands: [0x8cc3d8, 0xa3cfdb, 0xbbdadb, 0xd2e3d8, 0xe6e8d2], far: 0xd9c9b8, near: 0xcfb09f, light: 0xf8f3d8 },
  dusk: { bands: [0x3d3068, 0x563b75, 0x74497f, 0x955c84, 0xb57585], far: 0x85527f, near: 0x6a4374, light: 0xe3b094 },
  night: { bands: [0x1a2145, 0x1f284f, 0x263159, 0x2e3a64], far: 0x2f3966, near: 0x28305a, light: 0x7080ac },
};

/** A wide open sky over two rows of flat-topped rocks, the farther the paler. */
export function paintCanyon(art: Art, scenery: Scenery): void {
  const { bands, far, near, light } = CANYONS[scenery];
  paintBands(art, bands);
  if (scenery === 'night') for (let i = 0; i < 50; i++) art.dot(Math.floor(chance(i, 1) * art.width), Math.floor(chance(i, 2) * 240), light);
  paintDisc(art, 250, 84, 24, light);
  const rows = [
    { color: far, ground: 330, rocks: [[96, 206, 46], [300, 236, 30], [470, 186, 58], [668, 222, 40]] },
    { color: near, ground: 364, rocks: [[14, 262, 54], [214, 286, 40], [386, 270, 30], [574, 280, 62], [752, 254, 44]] },
  ] as const;
  for (const { color, ground, rocks } of rows) {
    // Steep down to a slope of rubble.
    const isRock = (x: number, y: number) =>
      rocks.some(([middle, top, half]) => y > top && Math.abs(x - middle) < half + (y - top) * 0.08 + Math.max(0, y - top - 50) * 0.3);
    art.fill((x, y) => (y > ground + Math.sin(x / 60) * 5 || isRock(x, y) ? color : undefined));
  }
}

/** Cold clear air: three ranges, the farther the paler, with snow on every peak. */
export function paintPeaks(art: Art): void {
  paintBands(art, [0x7c9fcf, 0x8caed8, 0x9dbde0, 0xafcce8, 0xc2dbef]);
  paintDisc(art, 130, 74, 22, 0xe6f0f4);
  const ranges = [
    { color: 0x9ab8db, snow: 0xc6dcee, peaks: [[90, 150, 0.8], [260, 110, 0.9], [450, 84, 0.8], [640, 124, 0.9]] },
    { color: 0x84a4cd, snow: 0xb6d0e8, peaks: [[20, 220, 0.9], [180, 196, 1.1], [360, 214, 1], [560, 186, 1], [740, 206, 1]] },
  ] as const;
  for (const { color, snow, peaks } of ranges) {
    art.fill((x, y) => {
      const above = peaks.filter(([peak, top, slope]) => y > top + Math.abs(x - peak) * slope);
      if (above.length === 0) return undefined;
      return above.some(([, top]) => y < top + 34 + Math.sin(x / 4) * 6) ? snow : color;
    });
  }
  for (let i = 0; i < 90; i++) art.dot(Math.floor(chance(i, 1) * art.width), Math.floor(chance(i, 2) * 380), 0xe9f4fb);
}

/** A hall at night: tall windows, pipes, and cogs as big as a house. */
export function paintFactory(art: Art): void {
  paintBands(art, [0x2b2549, 0x2f284e, 0x332c53, 0x372f58]);
  for (const left of [70, 228, 386, 544, 702]) {
    art.rect(left, 40, 92, 150, 0x3b4474);
    paintWindow(art, left, 40, 92, 150);
  }
  paintCog(art, 180, 292, 58, 10, 0x40376a);
  paintCog(art, 268, 350, 40, 8, 0x3b3262);
  paintCog(art, 610, 300, 66, 12, 0x40376a);
  for (const [y, color] of [[14, 0x453c6e], [24, 0x3e3565]] as const) {
    art.rect(0, y, art.width, 6, color);
    art.rect(0, y, art.width, 1, 0x554b80);
    for (let x = 30; x < art.width; x += 96) art.rect(x, y - 2, 6, 10, 0x4d4378);
  }
}

function paintWindow(art: Art, left: number, top: number, width: number, height: number): void {
  // A moon behind the glass, the same for all windows.
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) if (Math.hypot(x - 440, y - 96) < 24) art.dot(x, y, 0x6a76a6);
  }
  for (let i = 0; i < 9; i++) art.dot(left + 4 + Math.floor(chance(i, left) * (width - 8)), top + 4 + Math.floor(chance(i, left, 2) * (height - 8)), 0x6a76a6);
  for (let x = left; x <= left + width; x += 23) art.rect(x - 1, top, 3, height, 0x28223f);
  for (let y = top; y <= top + height; y += 30) art.rect(left - 1, y - 1, width + 3, 3, 0x28223f);
}

function paintCog(art: Art, middleX: number, middleY: number, radius: number, teeth: number, color: number): void {
  art.fill((x, y) => {
    const [dx, dy] = [x - middleX, y - middleY];
    const distance = Math.hypot(dx, dy);
    const turn = ((Math.atan2(dy, dx) / (2 * Math.PI)) * teeth + teeth) % 1;
    return distance < radius + (turn < 0.5 ? 8 : 0) && distance > radius * 0.35 ? color : undefined;
  });
}

/** Mist in a jungle, with the sun behind the disc and rays all around it. */
export function paintJungle(art: Art): void {
  paintBands(art, [0x3d7f7c, 0x478a80, 0x529585, 0x60a18b, 0x70ad92]);
  art.fill((x, y) => {
    const turn = (Math.atan2(y - 216, x - 384) / (2 * Math.PI)) * 18 + 18;
    return turn % 1 < 0.5 && Math.hypot(x - 384, y - 216) > 60 ? mistAt(y) : undefined;
  });
  const [far, near] = [0x3f7f74, 0x37726b];
  for (const [root, top, lean, color] of [[90, 190, 14, far], [690, 176, -18, far], [196, 262, -10, near], [580, 270, 12, near]] as const) {
    art.fill((x, y) => {
      if (y < top) return undefined;
      const up = 1 - (y - top) / (432 - top);
      return Math.abs(x - root - lean * up * up) < 4 ? color : undefined;
    });
    for (const [dx, dy] of [[-1, 0.35], [1, 0.35], [-0.8, -0.2], [0.8, -0.2], [-0.4, 0.8], [0.4, 0.8]] as const) {
      for (let along = 0; along < 46; along++) {
        const [x, y] = [Math.round(root + lean + dx * along), Math.round(top + dy * along + (along * along) / 70)];
        art.rect(x - 1, y, 3, Math.max(1, 7 - Math.floor(along / 8)), color);
      }
    }
  }
}

function mistAt(y: number): number {
  return [0x468983, 0x519488, 0x5da08e, 0x6bac94, 0x7bb89b][Math.min(4, Math.floor(y / 80))]!;
}

/** A sun with a face, carved into the middle of the stone disc. */
export function carveSun(art: Art): void {
  const [middleX, middleY] = [384, 216];
  const [groove, light, gold] = [0x7a4c45, 0xefcf8e, 0xf2b84b];
  art.fill((x, y) => {
    const [dx, dy] = [x - middleX + 0.5, y - middleY + 0.5];
    const distance = Math.hypot(dx, dy);
    if (distance > 58) return undefined;
    const ray = ((Math.atan2(dy, dx) / (2 * Math.PI)) * 16 + 16) % 1;
    const toRay = Math.abs(ray - 0.5) * 2;
    if (distance < 29) return distance > 27 ? groove : distance > 25 && dy < 0 ? light : gold;
    if (distance < 32) return undefined;
    const half = 1 - (distance - 32) / 26;
    if (toRay > half + 0.12) return undefined;
    return toRay > half - 0.1 ? groove : gold;
  });
  // Closed eyes and a calm smile.
  for (const side of [-1, 1]) {
    for (let i = -5; i <= 5; i++) {
      const x = middleX + side * 11 + i;
      art.rect(x, middleY - 4 + Math.round((25 - i * i) / 9), 1, 2, groove);
    }
  }
  for (let i = -9; i <= 9; i++) art.rect(middleX + i, middleY + 9 + Math.round((81 - i * i) / 18), 1, 2, groove);
  art.rect(middleX - 1, middleY, 3, 7, groove);
}

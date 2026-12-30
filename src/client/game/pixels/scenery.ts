import type { Scenery } from '../../../shared/protocol.ts';
import { type Art, chance } from './Art.ts';

/**
 * What is far behind the Map. All of it is flat colour with few shapes and little contrast, so that Players and
 * Traps stand out.
 */
export function paintScenery(art: Art, scenery: Scenery): void {
  PAINTERS[scenery](art);
}

const PAINTERS: Record<Scenery, (art: Art) => void> = { day: paintDay, dusk: paintDusk, night: paintNight };

/** A clear day: a pale sky, three flat clouds and one far hill. */
function paintDay(art: Art): void {
  paintBands(art, [0x86bcd6, 0x94c6dc, 0xa3d0e1, 0xb2d9e6, 0xc1e2ea]);
  for (const [x, y, size] of [[96, 96, 1], [404, 60, 0.8], [656, 128, 1.2]] as const) paintCloud(art, x, y, size, 0xd6ecf1);
  paintRidge(art, 306, 16, 0x9fcbd3);
}

/** Dusk: the colours of a sunset without its details, a large pale sun and one mountain range. */
function paintDusk(art: Art): void {
  paintBands(art, [0x2b2252, 0x35295f, 0x40306b, 0x4d3876, 0x5c4180]);
  paintDisc(art, 540, 262, 44, 0x76558f);
  paintRange(art, 0x382b62);
}

/** Night: nearly one dark blue, with a moon and a few stars. */
function paintNight(art: Art): void {
  paintBands(art, [0x1c2547, 0x202b50, 0x253259]);
  for (let i = 0; i < 34; i++) art.dot(Math.floor(chance(i, 1) * art.width), Math.floor(chance(i, 2) * 240), 0x566596);
  paintDisc(art, 640, 74, 24, 0x5f6e9d);
  paintDisc(art, 630, 67, 21, 0x1c2547);
}

/** Even stripes of flat colour, from the top down to the pit. */
export function paintBands(art: Art, colors: readonly number[]): void {
  const height = Math.ceil(400 / colors.length);
  art.fill((_x, y) => colors[Math.min(colors.length - 1, Math.floor(y / height))]);
}

export function paintDisc(art: Art, middleX: number, middleY: number, radius: number, color: number): void {
  art.fill((x, y) => (Math.hypot(x - middleX, y - middleY) < radius ? color : undefined));
}

export function paintCloud(art: Art, middle: number, bottom: number, size: number, color: number): void {
  const puffs = [[-26, 9], [-10, 17], [10, 13], [27, 8]] as const;
  art.fill((x, y) =>
    y <= bottom && puffs.some(([dx, radius]) => Math.hypot((x - middle - dx * size) / 1.3, y - bottom) < radius * size)
      ? color
      : undefined,
  );
}

function paintRidge(art: Art, top: number, wave: number, color: number): void {
  art.fill((x, y) => (y > top + Math.sin(x / 95) * wave + Math.sin(x / 41 + 2) * wave * 0.3 ? color : undefined));
}

function paintRange(art: Art, color: number): void {
  const peaks = [[60, 236, 1.1], [214, 206, 1], [352, 252, 1.3], [470, 270, 1.2], [610, 256, 1.2], [724, 212, 1]] as const;
  art.fill((x, y) => (peaks.some(([peak, top, slope]) => y > top + Math.abs(x - peak) * slope) || y > 318 ? color : undefined));
}

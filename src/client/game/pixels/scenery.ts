import { type Art, chance } from './Art.ts';

/**
 * A night sky, far behind the Map: nearly one dark blue, with a moon and a few stars. It is this plain so that
 * Players and Traps stand out.
 */
export function paintScenery(art: Art): void {
  paintBands(art, [0x1c2547, 0x202b50, 0x253259]);
  for (let i = 0; i < 34; i++) art.dot(Math.floor(chance(i, 1) * art.width), Math.floor(chance(i, 2) * 240), 0x566596);
  paintDisc(art, 640, 74, 24, 0x5f6e9d);
  paintDisc(art, 630, 67, 21, 0x1c2547);
}

/** Even stripes of flat colour, from the top down to the pit. */
function paintBands(art: Art, colors: readonly number[]): void {
  const height = Math.ceil(400 / colors.length);
  art.fill((_x, y) => colors[Math.min(colors.length - 1, Math.floor(y / height))]);
}

function paintDisc(art: Art, middleX: number, middleY: number, radius: number, color: number): void {
  art.fill((x, y) => (Math.hypot(x - middleX, y - middleY) < radius ? color : undefined));
}

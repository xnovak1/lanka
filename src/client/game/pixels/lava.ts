import { type Art, chance, dither } from './Art.ts';
import { P } from './palette.ts';

export const LAVA_FRAMES = 8;
export const LAVA_HEIGHT = 40;
/** How far down the strip the lava begins. Heat rises above it. */
const SURFACE = 18;

/** One moment of the lava, on a strip as wide as the Map. */
export function paintLava(art: Art, frame: number): void {
  const phase = (frame / LAVA_FRAMES) * Math.PI * 2;
  for (let x = 0; x < art.width; x++) {
    const top = Math.round(SURFACE + Math.sin(x / 7 + phase) * 1.4 + Math.sin(x / 17 - phase) * 1.6);
    for (let y = top; y < art.height; y++) {
      const depth = y - top;
      const flow = Math.sin(x / 9 + Math.sin(y / 3 + phase) * 1.2) + Math.sin(x / 23 + y / 2 - phase);
      const level = depth + flow * 2.2;
      art.dot(
        x,
        y,
        depth === 0 ? P.ember5 : depth === 1 ? P.ember4 : level < 4 ? P.ember3 : level < 8 ? P.ember2 : level < 15 ? P.ember1 : P.ember0,
      );
    }
    for (let y = top - 12; y < top; y++) if (dither(x, y, 0.55 - (top - y) / 18)) art.dot(x, y, P.ember2, 0.55);
  }
  // Bubbles grow and burst, each at its own time.
  for (let i = 0; i < 26; i++) {
    const age = (frame + Math.floor(chance(i, 5) * LAVA_FRAMES)) % LAVA_FRAMES;
    const x = Math.round(chance(i, 6) * art.width);
    const y = SURFACE + 2;
    if (age < 2) art.rect(x - 1, y - age, 3, 2 + age, P.ember4);
    else if (age === 2) {
      art.rect(x - 2, y - 3, 5, 4, P.ember3);
      art.dot(x - 1, y - 2, P.ember5);
    } else for (const dx of [-3, 0, 3]) art.dot(x + dx, y - 5 - (dx === 0 ? 2 : 0), P.ember4);
  }
}

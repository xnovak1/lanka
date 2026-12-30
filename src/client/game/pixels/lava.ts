import { type Art, chance, dither } from './Art.ts';
import type { PitLook } from '../looks/Look.ts';

export const LAVA_FRAMES = 8;
export const LAVA_HEIGHT = 40;
/** How far down the strip the lava begins. Heat rises above it. */
export const SURFACE = 18;

/** One moment of the lava, or of whatever else is in the pit, on a strip as wide as the Map. */
export function paintLava(art: Art, frame: number, { colors, haze, hasBubbles }: PitLook): void {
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
        colors[depth < 2 ? depth : level < 4 ? 2 : level < 8 ? 3 : level < 15 ? 4 : 5]!,
      );
    }
    for (let y = top - 12; y < top; y++) if (dither(x, y, 0.55 - (top - y) / 18)) art.dot(x, y, haze, 0.55);
  }
  if (!hasBubbles) return;
  const [brightest, bright, middle] = colors;
  // Bubbles grow and burst, each at its own time.
  for (let i = 0; i < 26; i++) {
    const age = (frame + Math.floor(chance(i, 5) * LAVA_FRAMES)) % LAVA_FRAMES;
    const x = Math.round(chance(i, 6) * art.width);
    const y = SURFACE + 2;
    if (age < 2) art.rect(x - 1, y - age, 3, 2 + age, bright!);
    else if (age === 2) {
      art.rect(x - 2, y - 3, 5, 4, middle!);
      art.dot(x - 1, y - 2, brightest!);
    } else for (const dx of [-3, 0, 3]) art.dot(x + dx, y - 5 - (dx === 0 ? 2 : 0), bright!);
  }
}

/** What is below the strip, once the lava has risen. */
export function paintLavaBody(art: Art, { colors }: PitLook): void {
  art.fill((x, y) => {
    const flow = Math.sin(x / 19 + Math.sin(y / 13) * 1.6) + Math.sin(x / 41 - y / 17);
    return flow > 1.5 && dither(x, y, 0.5) ? colors[4]! : colors[5]!;
  });
}

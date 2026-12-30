import type Phaser from 'phaser';
import { CELL } from '../cells.ts';
import { type Art, dither, frames } from './Art.ts';
import { P } from './palette.ts';

const FLAME_FRAMES = 8;
const STEPS_PER_FRAME = 4;
/** How wide the pictures of flames are, in pixels of the art. */
export const FLAME_WIDTH = CELL + 2;

export function flameFrame(step: number): number {
  return Math.floor(step / STEPS_PER_FRAME) % FLAME_FRAMES;
}

const HEAT = [P.ember1, P.ember2, P.ember3, P.ember4, P.ember5] as const;

/** How hot a pixel of a jet of fire is, from 0 at the edge to 1, or below 0 outside. */
function heatAt(x: number, y: number, length: number, phase: number): number {
  const pixels = length - y;
  const up = pixels / length;
  if (up < 0 || up >= 1) return -1;
  const centre = (FLAME_WIDTH - 1) / 2 + Math.sin(up * 5 - phase) * up;
  const side = x < centre ? 0 : 2.6;
  const ripple = Math.sin(pixels * 0.8 - phase * 2 + side) * 0.9 - 0.5;
  // Narrow at the nozzle, and round at the tip.
  const profile = Math.min(1, 0.5 + pixels / 28) * Math.min(1, (y + 1) / 7) ** 0.6;
  const half = (CELL / 2) * profile + ripple * Math.min(1, up * 4);
  if (half <= 0.4) return -1;
  const across = Math.abs(x - centre) / half;
  return across > 1 ? -1 : (1 - across ** 1.6) * (1 - up * 0.72);
}

function paintFlames(art: Art, length: number, frame: number): void {
  const phase = (frame / FLAME_FRAMES) * Math.PI * 2;
  art.fill((x, y) => {
    const heat = heatAt(x, y, length, phase);
    if (heat < 0) return undefined;
    const level = Math.min(0.999, heat * 1.25) * HEAT.length;
    const whole = Math.floor(level);
    return HEAT[Math.min(HEAT.length - 1, whole + (dither(x, y, (level - whole - 0.7) * 3) ? 1 : 0))];
  });
  art.outline(P.ember0);
}

/** A jet of fire that shoots up from the bottom of the picture, this many pixels of the art long. */
export function flameFrames(scene: Phaser.Scene, length: number): readonly string[] {
  return frames(scene, `flames-${length}`, FLAME_FRAMES, FLAME_WIDTH, length + 1, (art, frame) => paintFlames(art, length, frame));
}

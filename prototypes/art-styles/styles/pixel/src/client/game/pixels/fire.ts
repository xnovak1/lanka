import type Phaser from 'phaser';
import { type Art, dither, frames, texture } from './Art.ts';
import { P } from './palette.ts';

export const FLAME_FRAMES = 8;
const STEPS_PER_FRAME = 4;

export function flameFrame(step: number): number {
  return Math.floor(step / STEPS_PER_FRAME) % FLAME_FRAMES;
}

const HEAT = [P.ember1, P.ember2, P.ember3, P.ember4, P.ember5] as const;

interface Shape {
  /** Half the width at a share of the height, as a share of the greatest one. */
  readonly profile: (up: number, pixels: number, left: number) => number;
  readonly width: number;
  readonly height: number;
  /** How far it leans, in pixels. */
  readonly sway: number;
}

export const CAMPFIRE = {
  profile: (up: number) => (up < 0.22 ? 0.72 + up * 1.27 : ((1 - up) / 0.78) ** 0.8),
  sway: 2,
};

export const JET = {
  profile: (_up: number, pixels: number, left: number) => Math.min(1, 0.5 + pixels / 28) * Math.min(1, (left + 1) / 7) ** 0.6,
  sway: 1,
};

/** How hot a pixel is, from 0 at the edge to 1, or below 0 outside. The flame rises from the middle of `bottom`. */
function heatAt(x: number, y: number, middle: number, bottom: number, shape: Shape, phase: number): number {
  const pixels = bottom - y;
  const up = pixels / shape.height;
  if (up < 0 || up >= 1) return -1;
  const centre = middle + Math.sin(up * 5 - phase) * shape.sway * up;
  const side = x < centre ? 0 : 2.6;
  const ripple = Math.sin(pixels * 0.8 - phase * 2 + side) * 0.9 - 0.5;
  const half = (shape.width / 2) * shape.profile(up, pixels, shape.height - pixels) + ripple * Math.min(1, up * 4);
  if (half <= 0.4) return -1;
  const across = Math.abs(x - centre) / half;
  return across > 1 ? -1 : (1 - across ** 1.6) * (1 - up * 0.72);
}

/** Paints flames, or with `frame` undefined just a sparse trace of how far they reach. */
export function paintFlames(art: Art, middle: number, bottom: number, shape: Shape, frame?: number): void {
  const phase = ((frame ?? 0) / FLAME_FRAMES) * Math.PI * 2;
  art.fill((x, y) => {
    const heat = heatAt(x, y, middle, bottom, shape, phase);
    if (heat < 0) return undefined;
    if (frame === undefined) return (x + y) % 2 === 0 && dither(x >> 1, y >> 1, 0.8) ? P.ember2 : undefined;
    const level = Math.min(0.999, heat * 1.25) * HEAT.length;
    const whole = Math.floor(level);
    return HEAT[Math.min(HEAT.length - 1, whole + (dither(x, y, (level - whole - 0.7) * 3) ? 1 : 0))];
  }, frame === undefined ? 0.55 : 1);
  if (frame !== undefined) art.outline(P.ember0);
}

export function flameFrames(
  scene: Phaser.Scene,
  name: string,
  width: number,
  height: number,
  shape: Shape,
): { readonly burning: readonly string[]; readonly trace: string } {
  const [middle, bottom] = [(width - 1) / 2, height - 1];
  return {
    burning: frames(scene, name, FLAME_FRAMES, width, height, (art, frame) => paintFlames(art, middle, bottom, shape, frame)),
    trace: texture(scene, `${name}-trace`, width, height, (art) => paintFlames(art, middle, bottom, shape)),
  };
}

/** A glowing bit that flies up as a warning. */
export function sparkPicture(scene: Phaser.Scene): string {
  return texture(scene, 'spark', 4, 4, (art) => {
    art.rect(1, 1, 2, 2, P.ember4);
    art.outline(P.ember0);
  });
}

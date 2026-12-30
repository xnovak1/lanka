import type Phaser from 'phaser';
import { bake, paper, randomFrom, star, type Ctx, type Point } from '../paper.ts';

/** Fire is a puppet show: a few cut-outs of tissue paper that take turns. */
export const FRAMES = 3;
const STEPS_PER_FRAME = 6;
export const frameAt = (step: number): number => Math.floor(step / STEPS_PER_FRAME) % FRAMES;

const TISSUES = [
  { fill: '#e8401f', rim: '#ffc36b', size: 1 },
  { fill: '#ff8a1f', rim: '#ffd07a', size: 0.72 },
  { fill: '#ffe06b', rim: '#fff8d8', size: 0.4 },
] as const;

/**
 * A flame with several tongues, standing on (width / 2, height). `narrowing` is how thin it gets towards
 * its end.
 */
export function flame(ctx: Ctx, width: number, height: number, seed: number, narrowing: number, only: number = TISSUES.length): void {
  TISSUES.slice(0, only).forEach(({ fill, rim, size }, layer) => {
    const random = randomFrom(seed * 10 + layer);
    const long = height * (layer === 0 ? 1 : size + (random() - 0.5) * 0.1);
    paper(ctx, outline(width, height, width * size, long, narrowing, random), { fill, rim, rimWidth: 1.2, grain: 0.7, shadow: layer === 0 ? 0 : 1 });
  });
}

function outline(boxWidth: number, bottom: number, width: number, long: number, narrowing: number, random: () => number): Point[] {
  const middle = boxWidth / 2;
  const tongues = Math.max(2, Math.round(long / 20));
  const half = (up: number) => (width / 2) * Math.min(1, 0.62 + up * 3) * (1 - narrowing * up) * Math.sqrt(Math.min(1, (1 - up) * 5));
  // Each side goes out along a tongue, and then steps back in.
  const side = (sign: 1 | -1, shift: number): Point[] => {
    const points: Point[] = [[middle + sign * half(0), bottom]];
    for (let i = 0; i < tongues; i++) {
      const at = (along: number) => Math.min(0.95, (i + along + shift) / (tongues + 0.6));
      const [out, tip, back] = [at(0.45), at(0.95 + random() * 0.15), at(0.92)];
      points.push([middle + sign * half(out), bottom - out * long]);
      points.push([middle + sign * half(tip) * 0.98, bottom - tip * long]);
      points.push([middle + sign * half(back) * 0.66, bottom - back * long]);
    }
    return points;
  };
  const tip: Point = [middle + (random() - 0.5) * width * 0.3, bottom - long];
  return [tip, ...side(1, 0.05).reverse(), ...side(-1, 0.3)];
}

/** Pencil dashes where flames will be. */
export function flameTrace(ctx: Ctx, width: number, height: number, narrowing: number): void {
  const shape = outline(width, height, width, height, narrowing, () => 0.5);
  ctx.save();
  ctx.beginPath();
  shape.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = 'rgb(232 64 31 / 13%)';
  ctx.fill();
  ctx.setLineDash([4, 4]);
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgb(190 50 30 / 60%)';
  ctx.stroke();
  ctx.restore();
}

export const SPARK_SIZE = 10;

export function sparkKey(scene: Phaser.Scene): string {
  return bake(
    scene,
    'spark',
    SPARK_SIZE,
    SPARK_SIZE,
    (ctx) => paper(ctx, star(5, 5, 4, 2, 5), { fill: '#ffc227', rim: '#c4471c', rimWidth: 0.9, grain: 0 }),
    false,
  );
}

import type Phaser from 'phaser';

/** Everything lit is painted once on a canvas, halo included, and then shown as an image. */

/** Pixels in a texture per pixel of the Map. */
const RESOLUTION = 2;
/** Room for the halo around whatever is painted. */
const PAD = 24;

export const GLASS = 0x0c1d2a;
export const STEEL = 0x5f7d8c;
export const FONT = '"Tilt Neon", "Trebuchet MS", sans-serif';

export type Paint = (ctx: CanvasRenderingContext2D) => void;

/** Paints a texture, unless there is one with this name already. */
export function bake(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  paint: Paint,
  { pad = PAD, resolution = RESOLUTION } = {},
): string {
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(
    key,
    Math.ceil((width + 2 * pad) * resolution),
    Math.ceil((height + 2 * pad) * resolution),
  )!;
  const ctx = texture.getContext();
  ctx.scale(resolution, resolution);
  ctx.translate(pad, pad);
  ctx.lineCap = ctx.lineJoin = 'round';
  paint(ctx);
  texture.refresh();
  return key;
}

/** An image whose painted (0, 0) is at (`x`, `y`). */
export function baked(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  paint: Paint,
  x = 0,
  y = 0,
): Phaser.GameObjects.Image {
  bake(scene, key, width, height, paint);
  return scene.add
    .image(x, y, key)
    .setOrigin(PAD / (width + 2 * PAD), PAD / (height + 2 * PAD))
    .setScale(1 / RESOLUTION);
}

/** The same with the middle of what is painted at (`x`, `y`), for things that turn or grow. */
export function bakedAround(
  scene: Phaser.Scene,
  key: string,
  size: number,
  paint: Paint,
  x = 0,
  y = 0,
): Phaser.GameObjects.Image {
  bake(scene, key, size, size, (ctx) => {
    ctx.translate(size / 2, size / 2);
    paint(ctx);
  });
  return scene.add.image(x, y, key).setScale(1 / RESOLUTION);
}

/** What `setScale` needs for a baked image to be this large. */
export const scaled = (scale: number) => scale / RESOLUTION;

export function css(color: number, alpha = 1): string {
  return `rgb(${color >> 16} ${(color >> 8) & 255} ${color & 255} / ${alpha})`;
}

export function mix(from: number, to: number, share: number): number {
  const channel = (shift: number) => {
    const [a, b] = [(from >> shift) & 255, (to >> shift) & 255];
    return Math.round(a + (b - a) * share) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

export interface TubeLook {
  width?: number;
  /** How far the light reaches. */
  glow?: number;
  /** How bright, from 0 to 1. */
  power?: number;
}

/** A lit tube along a path: a halo, coloured glass and a hot core. */
export function tube(
  ctx: CanvasRenderingContext2D,
  color: number,
  path: Path2D | string,
  { width = 3, glow = 9, power = 1 }: TubeLook = {},
): void {
  const line = typeof path === 'string' ? new Path2D(path) : path;
  ctx.save();
  const { a } = ctx.getTransform();
  ctx.lineCap = ctx.lineJoin = 'round';
  // Shadows ignore the scale of the canvas.
  ctx.shadowColor = css(color, power);
  ctx.strokeStyle = css(color, 0.55 * power);
  ctx.lineWidth = width;
  for (const reach of [glow * 1.7, glow * 0.6]) {
    ctx.shadowBlur = reach * a;
    ctx.stroke(line);
  }
  ctx.shadowBlur = 0;
  ctx.strokeStyle = css(color, power);
  ctx.stroke(line);
  ctx.strokeStyle = css(mix(color, 0xffffff, 0.78), power);
  ctx.lineWidth = width * 0.42;
  ctx.stroke(line);
  ctx.restore();
}

/** The same tube without power: grey glass that shows where the light will be. */
export function unlit(ctx: CanvasRenderingContext2D, color: number, path: string, width = 3): void {
  const line = new Path2D(path);
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = css(mix(color, 0x44525c, 0.55), 0.6);
  ctx.lineWidth = width;
  ctx.stroke(line);
  ctx.strokeStyle = css(mix(color, 0xc8d8e0, 0.7), 0.5);
  ctx.lineWidth = 0.8;
  ctx.stroke(line);
  ctx.restore();
}

/** A dark glass box that fills its space exactly, tinted by the tube on it. */
export function glass(
  ctx: CanvasRenderingContext2D,
  color: number,
  x: number,
  y: number,
  width: number,
  height: number,
  radius = 4,
): void {
  const fill = ctx.createLinearGradient(x, y, x, y + height);
  fill.addColorStop(0, css(mix(GLASS, color, 0.34)));
  fill.addColorStop(0.55, css(mix(GLASS, color, 0.14)));
  fill.addColorStop(1, css(mix(GLASS, color, 0.22)));
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

/** A metal clip that holds a tube. */
export function clip(ctx: CanvasRenderingContext2D, x: number, y: number, width = 4, height = 6): void {
  ctx.fillStyle = css(0x02060a);
  ctx.fillRect(x - width / 2 - 0.7, y - height / 2 - 0.7, width + 1.4, height + 1.4);
  ctx.fillStyle = css(0x9fb4bf);
  ctx.fillRect(x - width / 2, y - height / 2, width, height);
}

/** The plate with red stripes that only Traps are mounted on. */
export function dangerPlate(
  ctx: CanvasRenderingContext2D,
  color: number,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 1.5);
  ctx.fillStyle = css(0x1a0509);
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = css(color);
  for (let left = x - height; left < x + width; left += 7) {
    ctx.beginPath();
    ctx.moveTo(left, y + height);
    ctx.lineTo(left + height, y);
    ctx.lineTo(left + height + 3.5, y);
    ctx.lineTo(left + 3.5, y + height);
    ctx.fill();
  }
  ctx.restore();
}

/** Soft round light. */
export function light(
  ctx: CanvasRenderingContext2D,
  color: number,
  x: number,
  y: number,
  radius: number,
  alpha: number,
): void {
  const fill = ctx.createRadialGradient(x, y, 0, x, y, radius);
  fill.addColorStop(0, css(color, alpha));
  fill.addColorStop(0.4, css(color, alpha * 0.4));
  fill.addColorStop(1, css(color, 0));
  ctx.fillStyle = fill;
  ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
}

/** A white light to tint, 128 pixels across. */
export function halo(scene: Phaser.Scene): string {
  return bake(scene, 'neon-halo', 128, 128, (ctx) => light(ctx, 0xffffff, 64, 64, 64, 1), { pad: 0, resolution: 1 });
}

/** A short white tube to tint, 16 by 4 pixels with its halo around it. */
export function shard(scene: Phaser.Scene): string {
  return bake(scene, 'neon-shard', 16, 4, (ctx) => tube(ctx, 0xffffff, 'M2 2H14', { width: 3.4, glow: 5 }), { pad: 8 });
}

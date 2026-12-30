import type Phaser from 'phaser';
import { PIXEL } from '../cells.ts';

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/** Whether a pixel is set in an ordered dither that covers this share of the area. */
export function dither(x: number, y: number, share: number): boolean {
  return share > (BAYER[y & 3]![x & 3]! + 0.5) / 16;
}

/** Always the same number from 0 up to 1 for the same arguments. */
export function chance(x: number, y = 0, seed = 0): number {
  let h = Math.imul(x + 374761, 668265263) ^ Math.imul(y + 11, 2246822519) ^ Math.imul(seed + 7, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A small picture that is painted pixel by pixel. */
export class Art {
  readonly width: number;
  readonly height: number;
  readonly #pixels: Uint32Array;
  readonly #image: ImageData;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.#image = new ImageData(width, height);
    this.#pixels = new Uint32Array(this.#image.data.buffer);
  }

  dot(x: number, y: number, color: number, alpha = 1): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const bytes = ((color & 255) << 16) | (color & 0xff00) | (color >> 16);
    this.#pixels[y * this.width + x] = ((Math.round(alpha * 255) << 24) | bytes) >>> 0;
  }

  erase(x: number, y: number): void {
    if (this.has(x, y)) this.#pixels[y * this.width + x] = 0;
  }

  has(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    return this.#pixels[y * this.width + x]! !== 0;
  }

  /** The colour of a pixel that has been painted. */
  colorAt(x: number, y: number): number | undefined {
    if (!this.has(x, y)) return undefined;
    const value = this.#pixels[y * this.width + x]!;
    return ((value & 255) << 16) | (value & 0xff00) | ((value >> 16) & 255);
  }

  rect(x: number, y: number, width: number, height: number, color: number, alpha = 1): void {
    for (let j = y; j < y + height; j++) for (let i = x; i < x + width; i++) this.dot(i, j, color, alpha);
  }

  /** Calls `color` for every pixel, which is left alone if it returns undefined. */
  fill(color: (x: number, y: number) => number | undefined, alpha = 1): void {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const c = color(x, y);
        if (c !== undefined) this.dot(x, y, c, alpha);
      }
    }
  }

  /** Draws rows of letters, each of which stands for a colour. Others are transparent. */
  rows(rows: readonly string[], colors: Readonly<Record<string, number>>, left = 0, top = 0): void {
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const color = colors[row[x]!];
        if (color !== undefined) this.dot(left + x, top + y, color);
      }
    });
  }

  /** Surrounds everything drawn so far with a line. */
  outline(color: number, withCorners = false): void {
    const edge: [number, number][] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.has(x, y)) continue;
        const beside = this.has(x - 1, y) || this.has(x + 1, y) || this.has(x, y - 1) || this.has(x, y + 1);
        const across =
          withCorners &&
          (this.has(x - 1, y - 1) || this.has(x + 1, y - 1) || this.has(x - 1, y + 1) || this.has(x + 1, y + 1));
        if (beside || across) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) this.dot(x, y, color);
  }

  drawOn(context: CanvasRenderingContext2D): void {
    context.putImageData(this.#image, 0, 0);
  }
}

/** Paints a texture the first time it is asked for. Returns its key. */
export function texture(scene: Phaser.Scene, key: string, width: number, height: number, paint: (art: Art) => void): string {
  if (!scene.textures.exists(key)) {
    const canvas = scene.textures.createCanvas(key, width, height)!;
    const art = new Art(width, height);
    paint(art);
    art.drawOn(canvas.context);
    canvas.refresh();
  }
  return key;
}

/** Paints one texture per frame of an animation. Returns their keys. */
export function frames(
  scene: Phaser.Scene,
  name: string,
  count: number,
  width: number,
  height: number,
  paint: (art: Art, frame: number) => void,
): string[] {
  return Array.from({ length: count }, (_, frame) =>
    texture(scene, `${name}-${frame}`, width, height, (art) => paint(art, frame)),
  );
}

/** Shows a texture with its top left corner at a pixel of the art. */
export function picture(scene: Phaser.Scene, key: string, x = 0, y = 0): Phaser.GameObjects.Image {
  return scene.add.image(x * PIXEL, y * PIXEL, key).setOrigin(0).setScale(PIXEL);
}

/** The nearest position on the grid of the art. */
export function snap(position: number): number {
  return Math.round(position / PIXEL) * PIXEL;
}

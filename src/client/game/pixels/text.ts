import type Phaser from 'phaser';
import { P } from './palette.ts';
import { texture } from './Art.ts';

/** 10 pixels high. */
const FONT = '18.6667px "Jersey 10", "Trebuchet MS", sans-serif';
/** Rows above and below the baseline. */
const [ABOVE, BELOW] = [16, 5];

// The game waits for it, because text that is already drawn wouldn't change once it arrives.
await Promise.allSettled([document.fonts.load(FONT, 'Aař')]);

let measuring: CanvasRenderingContext2D | undefined;

/** Text on the grid of the art, with an outline. Returns the key of its texture. */
export function textPicture(
  scene: Phaser.Scene,
  text: string,
  color: number,
  outline: number = P.ink,
): string {
  measuring ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const context = measuring;
  context.font = FONT;
  const width = Math.ceil(context.measureText(text).width) + 4;
  const height = ABOVE + BELOW;
  return texture(scene, `text-${color}-${outline}-${text}`, width, height, (art) => {
    context.canvas.width = width;
    context.canvas.height = height;
    context.font = FONT;
    context.fillText(text, 2, ABOVE);
    const { data } = context.getImageData(0, 0, width, height);
    art.fill((x, y) => (data[(y * width + x) * 4 + 3]! > 110 ? color : undefined));
    art.outline(outline, true);
  });
}

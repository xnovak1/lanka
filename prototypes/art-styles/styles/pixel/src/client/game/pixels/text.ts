import type Phaser from 'phaser';
import { P } from './palette.ts';
import { texture } from './Art.ts';

const FONTS = {
  /** 7 pixels high. Its letters are half a pixel wide in places, see `fitted`. */
  small: { css: '12.5px VT323, "Trebuchet MS", sans-serif', above: 11, below: 5 },
  /** 10 pixels high. */
  large: { css: '18.6667px "Jersey 10", "Trebuchet MS", sans-serif', above: 16, below: 5 },
} as const;

// The game waits for these, because text that is already drawn wouldn't change once they arrive.
await Promise.allSettled(
  Object.values(FONTS).map(({ css }) => document.fonts.load(css, 'Aař')),
);

let measuring: CanvasRenderingContext2D | undefined;

/** Text on the grid of the art, with an outline. Returns the key of its texture. */
export function textPicture(
  scene: Phaser.Scene,
  text: string,
  color: number,
  size: keyof typeof FONTS = 'small',
  outline: number = P.ink,
): string {
  const { css, above, below } = FONTS[size];
  measuring ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const context = measuring;
  context.font = css;
  const width = Math.ceil(context.measureText(text).width) + 4;
  const height = above + below;
  return texture(scene, `text-${size}-${color}-${outline}-${text}`, width, height, (art) => {
    context.canvas.width = width;
    context.canvas.height = height;
    context.font = css;
    if (size === 'small') fitted(context, text, above, height);
    else context.fillText(text, 2, above);
    const { data } = context.getImageData(0, 0, width, height);
    art.fill((x, y) => (data[(y * width + x) * 4 + 3]! > 110 ? color : undefined));
    art.outline(outline, true);
  });
}

/** Draws letters one by one, each moved by half a pixel if that makes its edges sharper. */
function fitted(context: CanvasRenderingContext2D, text: string, baseline: number, height: number): void {
  let left = 2;
  for (const letter of text) {
    const width = Math.max(1, Math.round(context.measureText(letter).width));
    // Accents are legible only where they are.
    const isPlain = letter < '\u0080';
    const blurs = [0, 0.5].map((offset) => {
      context.clearRect(left, 0, width + 4, height);
      context.fillText(letter, left + offset, baseline);
      const { data } = context.getImageData(left, 0, width + 2, height);
      let blur = 0;
      for (let i = 3; i < data.length; i += 4) blur += Math.min(data[i]!, 255 - data[i]!);
      return blur;
    });
    context.clearRect(left, 0, width + 4, height);
    context.fillText(letter, left + (isPlain && blurs[1]! < blurs[0]! ? 0.5 : 0), baseline);
    left += width;
  }
}

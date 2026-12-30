import type { Page } from '@playwright/test';

/** The canvas of the game. The Lobby has some too, with pictures of the Maps. */
export const GAME = '.game canvas';

/**
 * Where a colour is on the game's canvas, as the average position from 0 to 1, or undefined if it is nowhere.
 * Reads the canvas in the page, because a screenshot takes much longer without a graphics card.
 */
export function findColor(page: Page, color: string): Promise<{ x: number; y: number } | undefined> {
  return page.locator(GAME).evaluate(async (element, wanted) => {
    const game = element as HTMLCanvasElement;
    const { width, height } = game;
    const context = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', {
      willReadFrequently: true,
    })!;
    // What WebGL drew can only be read in the same frame, so this has to run right after the game's own update.
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => {
        context.drawImage(game, 0, 0);
        resolve();
      }),
    );
    const pixels = context.getImageData(0, 0, width, height).data;
    const [red, green, blue] = [1, 3, 5].map((at) => parseInt(wanted.slice(at, at + 2), 16));
    let [count, sumX, sumY] = [0, 0, 0];
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] !== red || pixels[i + 1] !== green || pixels[i + 2] !== blue) continue;
      count++;
      sumX += (i / 4) % width;
      sumY += Math.floor(i / 4 / width);
    }
    return count === 0 ? undefined : { x: sumX / count / width, y: sumY / count / height };
  }, color);
}

import type { Page } from '@playwright/test';

/** Where a colour is on the game's canvas, as the average position from 0 to 1, or undefined if it is nowhere. */
export async function findColor(page: Page, color: string): Promise<{ x: number; y: number } | undefined> {
  const png = await page.locator('canvas').screenshot();
  return page.evaluate(
    async ([data, wanted]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const context = Object.assign(document.createElement('canvas'), {
        width: image.width,
        height: image.height,
      }).getContext('2d')!;
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, image.width, image.height).data;
      const [red, green, blue] = [1, 3, 5].map((at) => parseInt(wanted.slice(at, at + 2), 16));
      let [count, sumX, sumY] = [0, 0, 0];
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] !== red || pixels[i + 1] !== green || pixels[i + 2] !== blue) continue;
        count++;
        sumX += (i / 4) % image.width;
        sumY += Math.floor(i / 4 / image.width);
      }
      return count === 0
        ? undefined
        : { x: sumX / count / image.width, y: sumY / count / image.height };
    },
    [png.toString('base64'), color] as const,
  );
}

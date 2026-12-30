/**
 * Paints the picture behind the pages, `src/client/backdrop.png`, from the same code as the Map. Run it again
 * after changing the scenery: node prototypes/art-styles/styles/pixel/backdrop.ts
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { build, type Rolldown } from 'vite';

const here = fileURLToPath(new URL('.', import.meta.url));
const source = fileURLToPath(new URL('../../../../src', import.meta.url));
const entry = `
  import { Art } from '${here}src/client/game/pixels/Art.ts';
  import { paintLava, paintScenery } from '${here}src/client/game/pixels/scenery.ts';
  import { paintTerrain } from '${here}src/client/game/pixels/terrain.ts';
  import { FIRST_MAP } from '${source}/shared/simulation/firstMap.ts';
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [768, 432];
  const context = canvas.getContext('2d');
  const add = (width, height, top, paint) => {
    const art = new Art(width, height);
    paint(art);
    const layer = document.createElement('canvas');
    [layer.width, layer.height] = [width, height];
    art.drawOn(layer.getContext('2d'));
    context.drawImage(layer, 0, top);
  };
  add(768, 432, 0, paintScenery);
  add(768, 40, 392, (art) => paintLava(art, 0, 8, 18));
  add(768, 432, 0, (art) => paintTerrain(art, FIRST_MAP));
  window.picture = canvas.toDataURL();
`;
const result = (await build({
  configFile: false,
  logLevel: 'warn',
  plugins: [{ name: 'entry', resolveId: (id) => (id === 'entry.ts' ? id : null), load: (id) => (id === 'entry.ts' ? entry : null) }],
  build: { write: false, rolldownOptions: { input: 'entry.ts', output: { format: 'iife' } } },
})) as Rolldown.RolldownOutput;
const browser = await chromium.launch();
const page = await browser.newPage();
await page.addScriptTag({ content: result.output[0].code });
const picture = await page.evaluate(() => (window as unknown as { picture: string }).picture);
await writeFile(`${here}src/client/backdrop.png`, Buffer.from(picture.split(',')[1]!, 'base64'));
await browser.close();

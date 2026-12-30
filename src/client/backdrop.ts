import { SCENERIES } from '../shared/protocol.ts';
import { FIRST_MAP } from '../shared/simulation/firstMap.ts';
import { CELL } from './game/cells.ts';
import { Art } from './game/pixels/Art.ts';
import { LAVA_HEIGHT, paintLava } from './game/pixels/lava.ts';
import { paintScenery } from './game/pixels/scenery.ts';
import { paintTerrain } from './game/pixels/terrain.ts';

/** Paints the empty Map behind the pages, with a random Scenery, with the same code as in the game but without loading Phaser. */
export function paintBackdrop(): void {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [FIRST_MAP.width * CELL, FIRST_MAP.height * CELL];
  const context = canvas.getContext('2d')!;
  const add = (height: number, paint: (art: Art) => void) => {
    const art = new Art(canvas.width, height);
    paint(art);
    const layer = document.createElement('canvas');
    [layer.width, layer.height] = [art.width, art.height];
    art.drawOn(layer.getContext('2d')!);
    context.drawImage(layer, 0, canvas.height - height);
  };
  const scenery = SCENERIES[Math.floor(Math.random() * SCENERIES.length)]!;
  add(canvas.height, (art) => paintScenery(art, scenery));
  add(LAVA_HEIGHT, (art) => paintLava(art, 0));
  add(canvas.height, (art) => paintTerrain(art, FIRST_MAP));
  document.body.style.backgroundImage = `url(${canvas.toDataURL()})`;
}

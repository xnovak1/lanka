import { MAPS } from '../shared/maps/catalogue.ts';
import { SCENERIES } from '../shared/protocol.ts';
import { CELL } from './game/cells.ts';
import { LOOKS } from './game/looks/looks.ts';
import { Art } from './game/pixels/Art.ts';
import { LAVA_HEIGHT, paintLava } from './game/pixels/lava.ts';
import { paintTerrain } from './game/pixels/terrain.ts';

/** Paints the empty Meadow behind the pages, with a random Scenery, with the same code as in the game but without loading Phaser. */
export function paintBackdrop(): void {
  const [{ map }, look] = [MAPS.meadow, LOOKS.meadow];
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [map.width * CELL, map.height * CELL];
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
  add(canvas.height, (art) => look.paintBackdrop(art, scenery));
  add(LAVA_HEIGHT, (art) => paintLava(art, 0, look.pit));
  add(canvas.height, (art) => paintTerrain(art, map, look.terrain));
  document.body.style.backgroundImage = `url(${canvas.toDataURL()})`;
}

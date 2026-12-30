import { flameLength } from '../../../shared/items/combos/firestorm.ts';
import { isBurning } from '../../../shared/items/definitions/flamethrower.ts';
import { CELL, CELL_SIZE } from '../cells.ts';
import { picture, texture } from '../pixels/Art.ts';
import { FLAME_WIDTH, flameFrame, flameFrames } from '../pixels/fire.ts';
import { P } from '../pixels/palette.ts';
import type { ComboDrawing } from './comboDrawings.ts';

const MIDDLE = CELL / 2;

/** A nozzle on the fan, and flames that are there exactly while those of the flamethrower are. */
export const drawFirestorm: ComboDrawing = (scene, figure, [fan], map) => {
  const length = Math.round(flameLength(fan, map) * CELL);
  // Turned like the fan, with the air coming out at half a cell above (0, 0), and the flames going up.
  const turned = scene.add
    .container((fan.x + 0.5) * CELL_SIZE, (fan.y + 0.5) * CELL_SIZE)
    .setAngle(fan.rotation * 90);
  figure.add(turned);
  const nozzle = texture(scene, 'nozzle', CELL, 8, (art) => {
    art.rows(['..RSSRRSSRRS..', '.RRSSRRSSRRSS.', '11111111111111', '33333333333332', '11111111111110', '.111111111110.'], { 0: P.stone0, 1: P.stone1, 2: P.stone2, 3: P.stone3, R: P.danger, S: P.stone4 }, 1, 1);
    art.outline(P.ink);
  });
  if (length <= 0) {
    turned.add(picture(scene, nozzle, -MIDDLE, -MIDDLE - 3));
    return () => {};
  }

  const flames = flameFrames(scene, length);
  const jet = picture(scene, flames[0]!, -FLAME_WIDTH / 2, -MIDDLE - length);
  turned.add([jet, picture(scene, nozzle, -MIDDLE, -MIDDLE - 3)]);

  return (step) => {
    jet.setVisible(isBurning(step)).setTexture(flames[flameFrame(step)]!);
  };
};

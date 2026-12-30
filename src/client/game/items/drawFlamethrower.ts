import { flameLength } from '../../../shared/items/combos/flamethrower.ts';
import { fireAt } from '../../../shared/items/definitions/fireplace.ts';
import { CELL, CELL_SIZE } from '../cells.ts';
import { picture, texture } from '../pixels/Art.ts';
import { flameFrame, flameFrames, JET, sparkPicture } from '../pixels/fire.ts';
import { P } from '../pixels/palette.ts';
import type { ComboDrawing } from './comboDrawings.ts';

const MIDDLE = CELL / 2;
const WIDTH = CELL + 2;

/** A nozzle on the fan, and a jet of fire that shows the same as the fireplace: cold, sparks, or flames. */
export const drawFlamethrower: ComboDrawing = (scene, figure, [fan], map) => {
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

  const { burning, trace } = flameFrames(scene, `jet-${length}`, WIDTH, length + 1, { ...JET, width: CELL, height: length });
  const pilot = flameFrames(scene, 'jet-pilot', CELL, 13, { ...JET, width: 11, height: Math.min(12, length) }).burning;
  const jet = picture(scene, trace, -WIDTH / 2, -MIDDLE - length);
  const small = picture(scene, pilot[0]!, -MIDDLE, -MIDDLE - 14);
  const sparks = Array.from({ length: Math.ceil(length / 9) }, () => picture(scene, sparkPicture(scene)));
  turned.add([jet, small, ...sparks, picture(scene, nozzle, -MIDDLE, -MIDDLE - 3)]);

  return (step) => {
    const fire = fireAt(step);
    jet.setTexture(fire === 'burning' ? burning[flameFrame(step)]! : trace);
    small.setVisible(fire === 'warning').setTexture(pilot[flameFrame(step)]!);
    sparks.forEach((spark, index) => {
      spark.setVisible(fire === 'warning');
      const along = (step / 40 + index / sparks.length) % 1;
      spark.setPosition(
        Math.round(Math.sin(index * 2.4 + along * 7) * 4 - 2) * 2,
        Math.round(-MIDDLE - 5 - along * (length - 6)) * 2,
      );
    });
  };
};

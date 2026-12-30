import { flameLength } from '../../../shared/items/combos/flamethrower.ts';
import { fireAt } from '../../../shared/items/definitions/fireplace.ts';
import { CELL_SIZE } from '../cells.ts';
import { bake, CutOut, dangerTape, image, paper, type Point } from '../paper.ts';
import type { ComboDrawing } from './comboDrawings.ts';
import { flame, flameTrace, frameAt, FRAMES, SPARK_SIZE, sparkKey } from './flames.ts';

const MIDDLE = CELL_SIZE / 2;
const WIDTH = 29;

/** A nozzle on the fan, and a jet of fire that shows the same as the fireplace: cold, sparks, or flames. */
export const drawFlamethrower: ComboDrawing = (scene, figure, [fan], map) => {
  const length = flameLength(fan, map) * CELL_SIZE;
  const angle = -(fan.rotation * Math.PI) / 2;
  const lift: Point = [1.8 * Math.cos(angle) - 3 * Math.sin(angle), 1.8 * Math.sin(angle) + 3 * Math.cos(angle)];
  // Turned like the fan, with (0, 0) in its middle.
  const jet = scene.add.container((fan.x + 0.5) * CELL_SIZE, (fan.y + 0.5) * CELL_SIZE).setAngle(fan.rotation * 90);
  figure.add(jet);

  const isLit = length > 0;
  const size = Math.max(1, length);
  // Fans near a Safe Zone have shorter flames.
  const cold = bake(scene, `jet-trace-${size}`, WIDTH, size, (ctx) => flameTrace(ctx, WIDTH, size, 0.12), false);
  const small = Array.from({ length: FRAMES }, (_, i) => bake(scene, `jet-small-${i}`, 22, 22, (ctx) => flame(ctx, 22, 22, i + 61, 0.4, 2)));
  const large = Array.from({ length: FRAMES }, (_, i) => bake(scene, `jet-${size}-${i}`, WIDTH, size, (ctx) => flame(ctx, WIDTH, size, i + 21, 0.12)));
  const reach = image(scene, cold).setPosition(-WIDTH / 2, -MIDDLE - size);
  jet.add(reach);
  const pilot = new CutOut(scene, jet, small[0]!, lift).place(-11, -MIDDLE - 20);
  const fire = new CutOut(scene, jet, large[0]!, lift).place(-WIDTH / 2, -MIDDLE - size);
  const sparks = Array.from({ length: Math.ceil(length / 20) }, () => image(scene, sparkKey(scene), SPARK_SIZE / 2, SPARK_SIZE / 2));
  jet.add(sparks);
  const nozzle = bake(scene, 'nozzle', CELL_SIZE, 11, (ctx) => {
    paper(ctx, [[5, 0], [27, 0], [30, 11], [2, 11]], { fill: '#565067', rimWidth: 1 });
    dangerTape(ctx, 3, 3.5, 26, 5);
  });
  new CutOut(scene, jet, nozzle, lift).place(-MIDDLE, -MIDDLE - 2);

  return (step) => {
    const now = isLit ? fireAt(step) : undefined;
    reach.setVisible(now === 'safe' || now === 'warning');
    fire.show(now === 'burning');
    pilot.show(now === 'warning');
    if (now === 'burning') fire.use(large[frameAt(step)]!);
    if (now === 'warning') pilot.use(small[frameAt(step)]!);
    sparks.forEach((spark, i) => {
      spark.setVisible(now === 'warning');
      if (now !== 'warning') return;
      const along = (step / 40 + i / sparks.length) % 1;
      spark.setPosition(Math.sin(i * 2.4 + along * 7) * 8, -MIDDLE - 6 - along * (length - 10)).setRotation(step * 0.1 + i);
    });
  };
};

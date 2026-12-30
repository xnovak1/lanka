import { fireAt } from '../../../shared/items/definitions/fireplace.ts';
import { CELL_SIZE } from '../cells.ts';
import { bake, crayon, CutOut, dangerTape, disc, image, liftIn, line, paper, rounded, still } from '../paper.ts';
import type { Drawing } from './Drawing.ts';
import { flame, flameTrace, frameAt, FRAMES, SPARK_SIZE, sparkKey } from './flames.ts';

const MIDDLE = CELL_SIZE / 2;
const BOTTOM = 2 * CELL_SIZE;
/** The top of the logs, where the flames begin. */
const LOGS = BOTTOM - 13;
const HEIGHT = LOGS;
const WIDTH = 28;
const SPARKS = 4;

/** Rolled paper logs on danger tape. They are cold while safe, throw sparks as a warning, and then burn. */
export const drawFireplace: Drawing = (scene, figure) => {
  const lift = liftIn(figure);
  const cold = bake(scene, 'fire-trace', WIDTH, HEIGHT, (ctx) => flameTrace(ctx, WIDTH, HEIGHT, 0.72), false);
  const small = Array.from({ length: FRAMES }, (_, i) => bake(scene, `fire-small-${i}`, 22, 17, (ctx) => flame(ctx, 22, 17, i + 41, 0.5, 2)));
  const large = Array.from({ length: FRAMES }, (_, i) => bake(scene, `fire-${i}`, WIDTH, HEIGHT, (ctx) => flame(ctx, WIDTH, HEIGHT, i + 1, 0.72)));
  const left = MIDDLE - WIDTH / 2;
  const reach = image(scene, cold).setPosition(left, 3);
  figure.add(reach);
  const pilot = new CutOut(scene, figure, small[0]!, lift).place(MIDDLE - 11, LOGS - 13);
  const fire = new CutOut(scene, figure, large[0]!, lift).place(left, 3);
  const sparks = Array.from({ length: SPARKS }, () => image(scene, sparkKey(scene), SPARK_SIZE / 2, SPARK_SIZE / 2));
  figure.add(sparks);

  const hearth = bake(scene, 'hearth', CELL_SIZE, BOTTOM, (ctx) => {
    for (const [x, fill] of [[3, '#8e5a3a'], [15, '#a06a45']] as const) {
      paper(ctx, rounded(x, LOGS - 2, 14, 9, 3), { fill, shadow: 1, rimWidth: 0.8, rim: '#d8a679' });
      crayon(ctx, [[x + 7, LOGS + 1], [x + 12, LOGS + 1.5]], '#5a3420', 0.9, x);
      paper(ctx, disc(x + 3, LOGS + 2.5, 3.4, 4.2, 12), { fill: '#f0d3a4', rimWidth: 0, grain: 0 });
      line(ctx, [[x + 2, LOGS + 2], [x + 3.5, LOGS + 1], [x + 4.4, LOGS + 3], [x + 2.6, LOGS + 4.4]], '#8e5a3a', 0.8);
    }
    dangerTape(ctx, 0, BOTTOM - 8, CELL_SIZE, 8);
  });
  still(scene, figure, hearth);

  return ({ step }) => {
    const now = fireAt(step);
    reach.setVisible(now !== 'burning');
    fire.show(now === 'burning');
    pilot.show(now === 'warning');
    if (now === 'burning') fire.use(large[frameAt(step)]!);
    if (now === 'warning') pilot.use(small[frameAt(step)]!);
    sparks.forEach((spark, i) => {
      spark.setVisible(now === 'warning');
      if (now !== 'warning') return;
      const risen = (step / 24 + i / SPARKS) % 1;
      spark
        .setPosition(MIDDLE + Math.sin(i * 2.4 + risen * 4) * 9, LOGS - 8 - risen * (HEIGHT - 14))
        .setRotation(step * 0.1 + i)
        .setAlpha(Math.min(1, (1 - risen) * 3));
    });
  };
};

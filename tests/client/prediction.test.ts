import { expect, test } from 'vitest';
import { PredictedRunner } from '../../src/client/netcode/PredictedRunner.ts';
import { holding, type Button } from '../../src/shared/simulation/buttons.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { createWorld, startRun, stepRun, type RunState, type World } from '../../src/shared/simulation/run.ts';
import { RUN_SPEED, STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';
import { delayedRun, largestError } from '../support/delayedRun.ts';

const FIELD = drawnMap([`S${'.'.repeat(58)}F`, '#'.repeat(60)]);

test.each([1, 3, 6, 9])('a Player walking from the first moment moves smoothly at %i steps of delay', (delay) => {
  const world = createWorld(FIELD, []);
  const shown = delayedRun({ world, frames: 240, delay: () => delay, ana: () => ['right'] }).map(({ body }) => body.x);
  const moves = shown.slice(1).map((x, index) => Math.abs(x - shown[index]!));
  expect(shown.at(-1)).toBeGreaterThan(20);
  expect(Math.max(...moves)).toBeLessThan((3 * RUN_SPEED) / STEPS_PER_SECOND);
});

test.each([
  { type: 'fan', x: 8, y: 7, rotation: 3 },
  { type: 'spring', x: 8, y: 7, rotation: 0 },
  // On the ground.
  { type: 'ice', x: 8, y: 8, rotation: 0 },
  { type: 'honey', x: 6, y: 8, rotation: 0 },
] as const)('$type moves the own Player before the server answers', (placement) => {
  const sky = Array.from({ length: 7 }, () => '.'.repeat(60));
  const map = drawnMap([...sky, `S${'.'.repeat(58)}F`, '#'.repeat(60)]);
  const world = createWorld(map, [{ ...placement, id: '1', ownerId: 'ben' }]);
  const inputs = new Map<number, Button[]>();
  const own = new PredictedRunner('ana', world, (step, held) => inputs.set(step, held));
  own.receive(startRun(world, ['ana']), 0);
  for (let frame = 0; frame < 70; frame++) {
    own.update(1000 / STEPS_PER_SECOND, holding(frame < 58 ? ['right'] : []));
  }
  const { body } = own.runner!;

  /** How far that is from where the server has the Player after the same inputs. */
  const distanceIn = (served: World) => {
    let state = startRun(served, ['ana']);
    const last = Math.round(own.moment!.step);
    while (state.step < last) state = stepRun(served, state, { ana: holding(inputs.get(state.step + 1) ?? []) });
    const { x, y } = state.runners.ana!.body;
    return Math.hypot(body.x - x, body.y - y);
  };
  expect(distanceIn(world)).toBeLessThan(0.5);
  expect(distanceIn(createWorld(map, []))).toBeGreaterThan(0.7);
});

test.each([
  { type: 'fan', x: 8, y: 7, rotation: 3 },
  { type: 'fan', x: 6, y: 8, rotation: 0 },
  { type: 'spring', x: 5, y: 7, rotation: 0 },
  { type: 'ice', x: 4, y: 8, rotation: 0 },
  { type: 'honey', x: 4, y: 8, rotation: 0 },
] as const)('$type turned $rotation times is still predicted exactly after a correction', (placement) => {
  const delay = 6;
  /** By then the browser has found out how far ahead it has to be. */
  const settled = 360;
  const knockedAt = settled + 95;
  const end = settled + 260;
  const sky = Array.from({ length: 7 }, () => '.'.repeat(60));
  const map = drawnMap([...sky, `S${'.'.repeat(58)}F`, `######.${'#'.repeat(53)}`, '#'.repeat(60)]);
  const world = createWorld(map, [{ ...placement, id: '1', ownerId: 'ben' }]);
  let last: RunState | undefined;
  const shown = delayedRun({
    world,
    frames: end,
    delay: () => delay,
    // Runs up to the Item, and then back and forth near it.
    ana(frame) {
      const time = frame - settled;
      const held: Button[] = time < 0 ? [] : time < 60 || time % 40 < 20 ? ['right'] : ['left'];
      return time % 50 === 45 ? [...held, 'jump'] : held;
    },
    meddle(state) {
      last = state;
      if (state.step !== knockedAt + 1) return state;
      const { body } = state.runners.ana!;
      return { ...state, runners: { ana: { body: { ...body, x: body.x - 0.3 } } } };
    },
  });

  /** The furthest the browser showed the Player from where the server had them at that step. */
  const furthest = (from: number, to: number) => {
    const between = shown.filter(({ frame }) => frame >= from && frame < to);
    expect(between.length).toBeGreaterThan(8);
    return largestError(between);
  };
  expect(last!.runners.ana!.outcome).toBeUndefined();
  expect(furthest(settled, knockedAt - 2 * delay)).toBeLessThan(0.001);
  expect(furthest(knockedAt - delay, knockedAt + delay)).toBeGreaterThan(0.2);
  // By then the correction has faded.
  expect(furthest(knockedAt + 80, end - 2 * delay)).toBeLessThan(0.001);
});

import { expect, test } from 'vitest';
import { PredictedRunner } from '../../src/client/netcode/PredictedRunner.ts';
import { PlayerInputs } from '../../src/server/PlayerInputs.ts';
import { holding, type Button } from '../../src/shared/simulation/buttons.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { createWorld, startRun, stepRun, type World } from '../../src/shared/simulation/run.ts';
import { RUN_SPEED, STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';

const FIELD = drawnMap([`S${'.'.repeat(58)}F`, '#'.repeat(60)]);

test.each([1, 3, 6, 9])('a Player walking from the first moment moves smoothly at %i steps of delay', (delay) => {
  const world = createWorld(FIELD, []);
  const inputs = new PlayerInputs();
  const right = holding(['right']);
  const arriving: { at: number; deliver: () => void }[] = [];
  let state = startRun(world, ['ana']);
  let frame = 0;
  const own = new PredictedRunner('ana', world, (step, held) => {
    arriving.push({ at: frame + delay, deliver: () => inputs.receive(step, holding(held), state.step) });
  });

  let largest = 0;
  let shown: number | undefined;
  for (; frame < 240; frame++) {
    for (const message of arriving.filter(({ at }) => at === frame)) message.deliver();
    state = stepRun(world, state, { ana: inputs.take(state.step + 1) });
    if (state.step % 2 === 0) {
      const [sent, newest] = [state, inputs.newest];
      arriving.push({ at: frame + delay, deliver: () => own.receive(sent, newest) });
    }
    own.update(1000 / STEPS_PER_SECOND, right);
    const x = own.runner?.body.x;
    if (x !== undefined && shown !== undefined) largest = Math.max(largest, Math.abs(x - shown));
    shown = x;
  }
  expect(shown).toBeGreaterThan(20);
  expect(largest).toBeLessThan((3 * RUN_SPEED) / STEPS_PER_SECOND);
});

test.each([
  { type: 'fan', x: 8, y: 7, rotation: 3 },
  { type: 'spring', x: 8, y: 7, rotation: 0 },
  // In place of the ground.
  { type: 'ice', x: 8, y: 8, rotation: 0 },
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
] as const)('$type turned $rotation times is still predicted exactly after a correction', (placement) => {
  const delay = 6;
  /** By then the browser has found out how far ahead it has to be. */
  const settled = 360;
  const knockedAt = settled + 95;
  const end = settled + 260;
  const sky = Array.from({ length: 7 }, () => '.'.repeat(60));
  const map = drawnMap([...sky, `S${'.'.repeat(58)}F`, `######.${'#'.repeat(53)}`, '#'.repeat(60)]);
  const world = createWorld(map, [{ ...placement, id: '1', ownerId: 'ben' }]);
  const inputs = new PlayerInputs();
  const arriving: { at: number; deliver: () => void }[] = [];
  const served = [startRun(world, ['ana'])];
  let frame = 0;
  const own = new PredictedRunner('ana', world, (step, held) => {
    arriving.push({ at: frame + delay, deliver: () => inputs.receive(step, holding(held), served.length - 1) });
  });

  const shown: { frame: number; step: number; x: number; y: number }[] = [];
  for (; frame < end; frame++) {
    for (const message of arriving.filter(({ at }) => at === frame)) message.deliver();
    let state = stepRun(world, served.at(-1)!, { ana: inputs.take(served.length) });
    if (frame === knockedAt) {
      // Something the browser can't know about.
      const { body } = state.runners.ana!;
      state = { ...state, runners: { ana: { body: { ...body, x: body.x - 0.3 } } } };
    }
    served.push(state);
    if (state.step % 2 === 0) {
      const [sent, newest] = [JSON.stringify(state), inputs.newest];
      arriving.push({ at: frame + delay, deliver: () => own.receive(JSON.parse(sent), newest) });
    }
    // Runs up to the Item, and then back and forth near it.
    const time = frame - settled;
    const held: Button[] = time < 0 ? [] : time < 60 || time % 40 < 20 ? ['right'] : ['left'];
    own.update(1000 / STEPS_PER_SECOND, holding(time % 50 === 45 ? [...held, 'jump'] : held));
    if (own.runner) shown.push({ frame, step: own.moment!.step, x: own.runner.body.x, y: own.runner.body.y });
  }

  /** The furthest the browser showed the Player from where the server had them at that step. */
  const furthest = (from: number, to: number) => {
    const distances = shown.flatMap(({ frame, step, x, y }) => {
      const [before, after] = [served[Math.floor(step)], served[Math.ceil(step)]];
      if (frame < from || frame >= to || !before || !after) return [];
      const [a, b] = [before.runners.ana!.body, after.runners.ana!.body];
      const progress = step % 1;
      return [Math.hypot(a.x + (b.x - a.x) * progress - x, a.y + (b.y - a.y) * progress - y)];
    });
    expect(distances.length).toBeGreaterThan(8);
    return Math.max(...distances);
  };
  expect(served.at(-1)!.runners.ana!.outcome).toBeUndefined();
  expect(furthest(settled, knockedAt - 2 * delay)).toBeLessThan(0.001);
  expect(furthest(knockedAt - delay, knockedAt + delay)).toBeGreaterThan(0.2);
  // By then the correction has faded.
  expect(furthest(knockedAt + 80, end - 2 * delay)).toBeLessThan(0.001);
});

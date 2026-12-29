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

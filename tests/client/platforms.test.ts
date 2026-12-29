import { expect, test } from 'vitest';
import { blendRunners } from '../../src/client/netcode/blendRunners.ts';
import { PredictedRunner } from '../../src/client/netcode/PredictedRunner.ts';
import { ReplayedRunners } from '../../src/client/netcode/ReplayedRunners.ts';
import { rideAlong } from '../../src/client/netcode/rideAlong.ts';
import { PlayerInputs } from '../../src/server/PlayerInputs.ts';
import type { ItemType } from '../../src/shared/items/catalogue.ts';
import { movingPlatformOffset } from '../../src/shared/items/definitions/movingPlatform.ts';
import type { Rotation } from '../../src/shared/items/Item.ts';
import { holding, type Button } from '../../src/shared/simulation/buttons.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import type { Body } from '../../src/shared/simulation/movement.ts';
import { createWorld, startRun, stepRun, type RunState } from '../../src/shared/simulation/run.ts';
import { STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';

const PIT = drawnMap([
  '......................',
  '......................',
  '......................',
  '.S..................F.',
  '####................##',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
]);
const LEDGE = 4;

interface Frame {
  /** The own Player as drawn. */
  own: Body;
  /** The same Player on the server, at the step that is drawn. */
  truth: Body;
  /** The other Player as drawn. */
  other: Body;
  step: number;
}

/** Plays with Ana in this browser and Ben elsewhere, at this many steps of delay each way. */
function play(
  delay: number,
  frames: number,
  item: { type: ItemType; rotation: Rotation },
  ana: (body: Body, step: number) => Button[],
  ben: (body: Body, step: number) => Button[],
): Frame[] {
  const world = createWorld(PIT, [{ id: '1', x: 4, y: LEDGE, ownerId: 'ben', ...item }]);
  const inputs = new PlayerInputs();
  const arriving: { at: number; deliver: () => void }[] = [];
  let state = startRun(world, ['ana', 'ben']);
  const history: RunState[] = [state];
  let frame = 0;
  const own = new PredictedRunner('ana', world, (step, held) => {
    arriving.push({ at: frame + delay, deliver: () => inputs.receive(step, holding(held), state.step) });
  });
  const others = new ReplayedRunners();
  const drawn: Omit<Frame, 'truth'>[] = [];
  // The server goes on for a while, because the browser is ahead of it.
  for (; frame < frames + 40; frame++) {
    const now = (frame * 1000) / STEPS_PER_SECOND;
    for (const message of arriving.filter(({ at }) => at === frame)) message.deliver();
    state = stepRun(world, state, {
      ana: inputs.take(state.step + 1),
      ben: holding(ben(state.runners.ben!.body, state.step)),
    });
    history.push(state);
    if (state.step % 2 === 0) {
      const [sent, newest] = [state, inputs.newest];
      arriving.push({
        at: frame + delay,
        deliver: () => {
          own.receive(sent, newest);
          others.receive(sent, now + (delay * 1000) / STEPS_PER_SECOND);
        },
      });
    }
    own.update(1000 / STEPS_PER_SECOND, holding(own.runner ? ana(own.runner.body, own.moment!.step) : []));
    const [moment, past] = [own.moment, others.momentAt(now)];
    if (frame >= frames || !moment || !past) continue;
    const other = rideAlong(others.at(now), world, past, moment.step).ben!.body;
    drawn.push({ own: own.runner!.body, other, step: moment.step });
  }
  return drawn.map((shown) => {
    const [from, to] = [history[Math.floor(shown.step)]!, history[Math.ceil(shown.step)]!];
    const truth = blendRunners(from.runners.ana!, to.runners.ana!, shown.step % 1).body;
    return { ...shown, truth };
  });
}

function largestError(frames: Frame[]): number {
  return Math.max(...frames.map(({ own, truth }) => Math.hypot(own.x - truth.x, own.y - truth.y)));
}

/** Gets there when it is back where it was placed. */
const board = (body: Body, step: number): Button[] => (step > 165 && step < 200 && body.x < 4.8 ? ['right'] : []);

test.each([1, 6, 12])('a ride on a moving Platform is predicted at %i steps of delay', (delay) => {
  const frames = play(delay, 450, { type: 'movingPlatform', rotation: 0 }, board, () => []).slice(200);
  expect(largestError(frames)).toBeLessThan(0.02);
  expect(Math.max(...frames.map(({ own }) => own.x))).toBeGreaterThan(7);
  for (const { own } of frames) expect(own.y).toBeCloseTo(LEDGE, 5);
});

test('others are drawn on the moving Platform that carries them', () => {
  // It goes down and up again, and nobody else moves.
  const frames = play(6, 450, { type: 'movingPlatform', rotation: 1 }, () => [], board).slice(200);
  const depths = frames.map(({ other }) => other.y);
  expect(Math.max(...depths)).toBeGreaterThan(LEDGE + 2);
  for (const { other, step } of frames) expect(other.y).toBeCloseTo(LEDGE + movingPlatformOffset(step), 2);
});

test.each([1, 6, 12])('a Platform that crumbles under someone else breaks in time at %i steps of delay', (delay) => {
  // Ben runs ahead and breaks it, and Ana comes too late to cross.
  const late = (body: Body, step: number): Button[] => (step > 45 && body.x < 5 ? ['right'] : []);
  const frames = play(delay, 150, { type: 'crumblingPlatform', rotation: 0 }, late, () => ['right']);
  // Ana's start may reach the server late, which moves her sideways. It breaks at the same step for both.
  for (const { own, truth } of frames) expect(own.y).toBeCloseTo(truth.y, 2);
  expect(frames.at(-1)!.own.y).toBeGreaterThan(LEDGE + 2);
});

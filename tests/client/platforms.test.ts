import { expect, test } from 'vitest';
import type { ItemType } from '../../src/shared/items/catalogue.ts';
import { movingPlatformOffset } from '../../src/shared/items/definitions/movingPlatform.ts';
import type { Rotation } from '../../src/shared/items/Item.ts';
import type { Button } from '../../src/shared/simulation/buttons.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import type { Body } from '../../src/shared/simulation/movement.ts';
import { createWorld } from '../../src/shared/simulation/run.ts';
import { delayedRun, largestError, type Shown } from '../support/delayedRun.ts';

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

type Way = (body: Body, step: number) => Button[];

/** Plays with Ana in this browser and Ben elsewhere, at this many steps of delay each way. */
function play(delay: number, frames: number, item: { type: ItemType; rotation: Rotation }, ana: Way, ben: Way): Shown[] {
  return delayedRun({
    world: createWorld(PIT, [{ id: '1', x: 4, y: LEDGE, ownerId: 'ben', ...item }]),
    // The server goes on for a while, because the browser is ahead of it.
    frames: frames + 40,
    delay: () => delay,
    ana: (_, shown) => (shown ? ana(shown.body, shown.step) : []),
    ben,
  }).filter(({ frame }) => frame < frames);
}

/** Gets there when it is back where it was placed. */
const board = (body: Body, step: number): Button[] => (step > 165 && step < 200 && body.x < 4.8 ? ['right'] : []);

test.each([1, 6, 12])('a ride on a moving Platform is predicted at %i steps of delay', (delay) => {
  const frames = play(delay, 450, { type: 'movingPlatform', rotation: 0 }, board, () => []).slice(200);
  expect(largestError(frames)).toBeLessThan(0.02);
  expect(Math.max(...frames.map(({ body }) => body.x))).toBeGreaterThan(7);
  for (const { body } of frames) expect(body.y).toBeCloseTo(LEDGE, 5);
});

test('others are drawn on the moving Platform that carries them', () => {
  // It goes down and up again, and nobody else moves.
  const frames = play(6, 450, { type: 'movingPlatform', rotation: 1 }, () => [], board).slice(200);
  const depths = frames.map(({ ben }) => ben!.y);
  expect(Math.max(...depths)).toBeGreaterThan(LEDGE + 2);
  for (const { ben, step } of frames) expect(ben!.y).toBeCloseTo(LEDGE + movingPlatformOffset(step), 2);
});

test.each([1, 6, 12])('a Platform that crumbles under someone else breaks in time at %i steps of delay', (delay) => {
  // Ben runs ahead and breaks it, and Ana comes too late to cross.
  const late = (body: Body, step: number): Button[] => (step > 45 && body.x < 5 ? ['right'] : []);
  const frames = play(delay, 150, { type: 'crumblingPlatform', rotation: 0 }, late, () => ['right']);
  // Ana's start may reach the server late, which moves her sideways. It breaks at the same step for both.
  for (const { body, truth } of frames) expect(body.y).toBeCloseTo(truth.y, 2);
  expect(frames.at(-1)!.body.y).toBeGreaterThan(LEDGE + 2);
});

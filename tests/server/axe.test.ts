import { afterEach, expect, test } from 'vitest';
import { axe } from '../../src/shared/items/definitions/axe.ts';
import { contains, type Box } from '../../src/shared/simulation/collision.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { bodyBox } from '../../src/shared/simulation/movement.ts';
import { AXE_SECONDS, STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';
import { TestRun } from '../support/TestRun.ts';

/** High enough for a Player to stand on the block, and for the axe to swing just above the floor. */
const TALL_HALL = drawnMap([
  ...Array.from({ length: 8 }, () => '.'.repeat(24)),
  `S${'.'.repeat(22)}F`,
  '#'.repeat(24),
]);
const FLOOR = 9;
const BLOCK = { item: 'axe', x: 11, y: 4 } as const;

let run: TestRun;
afterEach(() => run?.server.stop());

/** Where the head of the axe kills now. */
function head(): readonly Box[] {
  const { step } = run.state;
  return axe.danger!({ step, state: undefined }).map((box) => ({ ...box, x: box.x + BLOCK.x, y: box.y + BLOCK.y }));
}

async function walkTo(x: number): Promise<void> {
  while (run.body().x < x) {
    if (run.outcome()) throw new Error(`Died at x = ${run.body().x}`);
    await run.play(2, ['right']);
  }
}

test('an axe kills whoever walks into its swing, for its owner', async () => {
  run = await TestRun.start({ map: TALL_HALL, players: 2, build: [BLOCK] });
  await run.play(180, [], ['right']);
  expect(run.outcome(1)).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[0]] });
  expect(run.outcome(0)).toBeUndefined();
});

test('a Player can jump over the head of an axe, through its handle and below the block', async () => {
  run = await TestRun.start({ map: TALL_HALL, build: [BLOCK] });
  // Gets there while the axe comes back from the other side.
  await run.waitUntil(16 / STEPS_PER_SECOND);
  await walkTo(11);
  let wasOver = false;
  while (!run.outcome()) {
    await run.play(2, run.body().x < 15 ? ['right', 'jump'] : ['right']);
    const { x, y } = run.body();
    const isBelowBlock = bodyBox(run.body()).y >= BLOCK.y + 1;
    wasOver ||= isBelowBlock && head().some((box) => y <= box.y && x > box.x && x < box.x + box.width);
  }
  expect(run.outcome()).toMatchObject({ type: 'finished' });
  expect(wasOver).toBe(true);
});

test('a Player can jump onto the block that holds an axe, and is safe there', async () => {
  run = await TestRun.start({ map: TALL_HALL, build: [BLOCK] });
  await walkTo(8);
  // Up to the side of the block, off it with a second jump, and back onto it.
  await run.play(16, ['right', 'jump']);
  await run.play(2, ['right']);
  await run.play(6, ['jump']);
  for (let i = 0; i < 30 && !run.body().grounded; i++) {
    await run.play(2, run.body().x < 11.6 ? ['right', 'jump'] : ['jump']);
  }
  expect(run.body()).toMatchObject({ y: BLOCK.y, grounded: true });
  await run.play(4 * AXE_SECONDS * STEPS_PER_SECOND, []);
  expect(run.outcome()).toBeUndefined();
  expect(run.body()).toMatchObject({ y: BLOCK.y, grounded: true });
  expect(run.body().y).toBeLessThan(FLOOR);
});

test('the head of an axe never leaves the space that the preview shows', () => {
  for (let step = 0; step <= 2 * AXE_SECONDS * STEPS_PER_SECOND; step++) {
    for (const box of axe.danger!({ step, state: undefined })) {
      expect(axe.reach!.some((space) => contains(space, box))).toBe(true);
    }
  }
});

test('an axe may not swing into a Safe Zone', async () => {
  // The Safe Zone of the start ends at x = 3, and the axe swings 3 cells to each side.
  run = await TestRun.start({ map: TALL_HALL, build: [{ ...BLOCK, x: 6 }] });
  await run.finish();
  await expect(run.next([{ ...BLOCK, x: 5, y: 3 }])).rejects.toThrow('could not place');
});

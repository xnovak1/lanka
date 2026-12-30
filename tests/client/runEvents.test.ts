import { expect, test } from 'vitest';
import { RunEvents, type RunEvent } from '../../src/client/game/RunEvents.ts';
import type { Button } from '../../src/shared/simulation/buttons.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import { TestRun, type Build } from '../support/TestRun.ts';

const SKY = Array.from({ length: 8 }, () => '.'.repeat(18));
const MAP = drawnMap([...SKY, `S${'.'.repeat(16)}F`, '#'.repeat(18)]);
const WITH_PIT = drawnMap([...SKY, `S${'.'.repeat(16)}F`, `#####${'.'.repeat(10)}###`, '.'.repeat(18)]);

/** What a browser notices in a Run on the server while the only Player holds these buttons, a while each. */
async function eventsOf(build: Build | Build[] | undefined, played: [steps: number, ...held: Button[]][], map = MAP) {
  const builds = Array.isArray(build) ? build : [build];
  const run = await TestRun.start({ map, players: builds.length, build: builds });
  const events = new RunEvents({ map, items: run.phase.items });
  const seen: RunEvent[] = [];
  for (const [steps, ...held] of played) {
    for (let step = 0; step < steps && !run.outcome(); step += 2) {
      await run.play(2, held);
      seen.push(...events.notice(run.state.runners, run.state));
    }
  }
  await run.server.stop();
  return seen.map((event) => (event.type === 'died' ? `died: ${event.cause}` : event.type));
}

test('a jump is noticed once, however briefly the button is held', async () => {
  expect(await eventsOf(undefined, [[10], [2, 'jump'], [60]])).toEqual(['jumped']);
  expect(await eventsOf(undefined, [[10], [60, 'jump']])).toEqual(['jumped']);
});

test('a spring launches a Player, who has not jumped', async () => {
  const spring: Build = { item: 'spring', x: 4, y: 8 };
  expect(await eventsOf(spring, [[26, 'right'], [14]])).toEqual(['sprang']);
});

test('being lifted by a fan is no jump', async () => {
  const fan: Build = { item: 'fan', x: 4, y: 8 };
  // Jumps onto the fan, and is carried up by it.
  const events = await eventsOf(fan, [[10], [30, 'jump', 'right'], [80]]);
  expect(events).toEqual(['jumped']);
});

test('a Trap, the pit and the finish end a Run differently', async () => {
  const walk: [number, ...Button[]][] = [[200, 'right']];
  expect(await eventsOf({ item: 'spikes', x: 5, y: 8 }, walk)).toEqual(['died: trap']);
  expect(await eventsOf(undefined, walk, WITH_PIT)).toEqual(['died: pit']);
  expect(await eventsOf(undefined, walk)).toEqual(['finished']);
});

test('a Player who disconnects dies without falling into the pit', async () => {
  const run = await TestRun.start({ map: MAP, players: 2 });
  const events = new RunEvents({ map: MAP, items: [] });
  events.notice(run.state.runners, run.state);
  run.players[1]!.disconnect();
  await run.players[0]!.session(({ players }) => players[1]!.away === true);
  run.server.clock.advance(100);
  const { state } = await run.players[0]!.next('run', ({ state }) => state.runners[run.ids[1]!]!.outcome !== undefined);
  expect(events.notice(state.runners, state)).toMatchObject([{ type: 'died', playerId: run.ids[1], cause: 'disconnected' }]);
  await run.server.stop();
});

test('all fires on the Map light up together, once in every cycle', async () => {
  // 2.1 seconds without flames, and 1.2 with them.
  const seen = await eventsOf({ item: 'flamethrower', x: 8, y: 2 }, [[400]]);
  expect(seen).toEqual(['ignited', 'ignited']);
});

test('a laser is heard every second', async () => {
  const seen = await eventsOf({ item: 'laser', x: 8, y: 2 }, [[130]]);
  expect(seen).toEqual(['fired', 'fired']);
});

test('an axe is heard once every time it swings through', async () => {
  // Each swing takes 1.3 seconds, and the Player at the start is out of its way.
  const seen = await eventsOf({ item: 'axe', x: 8, y: 2 }, [[156]]);
  expect(seen).toEqual(['swung', 'swung']);
});

test('going through a portal is noticed once, and is no jump', async () => {
  const seen = await eventsOf([{ item: 'portal', x: 5, y: 7 }, { item: 'portal', x: 9, y: 7 }], [[60, 'right']]);
  expect(seen).toEqual(['warped']);
});

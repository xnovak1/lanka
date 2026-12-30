import { afterEach, expect, test } from 'vitest';
import type { PhaseView } from '../../src/shared/protocol.ts';
import type { Button } from '../../src/shared/simulation/buttons.ts';
import { drawnMap, type GameMap } from '../../src/shared/simulation/GameMap.ts';
import { TestRun } from '../support/TestRun.ts';

/** The finish is a walk to the right, and the pit a walk to the left. */
const FINISH_OR_PIT = drawnMap(['..........', '...SSS...F', '..########']);

/**
 * With four Players, the first two fall onto the finish together, and the others can walk there. From
 * the middle, where Sudden Death starts, everyone has to walk.
 */
const DROP = drawnMap(['....', 'SSSS', '..##', 'FF..', '####']);

/** Three Players fall onto the finish in the same step, unless the last one goes right to miss it. */
const WIDE_FINISH = drawnMap(['......', 'SSSSSS', '......', '......', '......', '......', '......', 'FFFFF.', '######']);

let run: TestRun;
afterEach(() => run.server.stop());

/** Plays every Round of a short Match with the same moves, and lets the last scores pass. */
async function playMatch(map: GameMap, ...held: Button[][]): Promise<void> {
  run = await TestRun.start({ map, players: held.length, rounds: 5 });
  for (let round = 1; round <= 5; round++) {
    if (round > 1) await run.next();
    await run.play(240, ...held);
  }
  await run.players[0]!.session(({ phase }) => phase.name === 'scores');
}

/** The very next phase, so that no other can come before it unnoticed. */
async function nextPhase(): Promise<PhaseView> {
  return (await run.players[0]!.session()).phase;
}

async function final(): Promise<{ suddenDeath?: true; standings: [string, number, number][] }> {
  const phase = await nextPhase();
  if (phase.name !== 'final') throw new Error(`Expected the final standings, not "${phase.name}"`);
  const { standings, suddenDeath } = phase;
  return {
    ...(suddenDeath && { suddenDeath }),
    standings: standings.map(({ player, points, rank }) => [player.name, points, rank]),
  };
}

test('Players tied for first run once more while the others watch, and the first to finish wins', async () => {
  await playMatch(DROP, [], [], ['left'], ['left']);
  await run.next();
  expect(run.phase).toEqual({ name: 'run', round: 5, rounds: 5, items: [], suddenDeath: true, map: 'meadow', scenery: expect.any(String) });
  expect(Object.keys(run.state.runners)).toEqual([run.ids[0], run.ids[1]]);

  // It is decided once the first has finished, although the second is still running.
  await run.play(240, ['left'], [], ['left'], ['left']);
  expect(Object.keys(run.state.runners)).toEqual([run.ids[0], run.ids[1]]);
  expect(run.outcome(0)).toMatchObject({ type: 'finished' });
  expect(run.outcome(1)).toBeUndefined();
  expect(await final()).toEqual({
    suddenDeath: true,
    standings: [
      ['Player 1', 750, 1],
      ['Player 2', 750, 2],
      ['Player 3', 575, 3],
      ['Player 4', 500, 4],
    ],
  });

  run.server.clock.advance(10_000);
  expect(await nextPhase()).toEqual({ name: 'lobby', rounds: 5, map: 'meadow' });
});

test('tied Players start Sudden Death from the same place, so that equal moves share the win', async () => {
  await playMatch(FINISH_OR_PIT, ['left'], ['left']);
  await run.next();
  expect(run.body(1)).toEqual(run.body(0));
  await run.play(240, ['right'], ['right']);
  expect(run.outcome(0)).toMatchObject({ type: 'finished' });
  expect(await final()).toEqual({
    suddenDeath: true,
    standings: [
      ['Player 1', 0, 1],
      ['Player 2', 0, 1],
    ],
  });
});

test('a Player who finishes after another tied Player has died wins', async () => {
  await playMatch(FINISH_OR_PIT, ['left'], ['left'], ['left']);
  await run.next();
  await run.play(240, ['left'], ['left'], ['right']);
  expect(await final()).toEqual({
    suddenDeath: true,
    standings: [
      ['Player 3', 0, 1],
      ['Player 1', 0, 2],
      ['Player 2', 0, 2],
    ],
  });
});

test('tied Players share the win if nobody finishes Sudden Death, even if one of them survives longer', async () => {
  await playMatch(FINISH_OR_PIT, ['left'], ['left']);
  await run.next();
  await run.play(240, ['left']);
  expect(run.outcome(0)).toMatchObject({ type: 'died' });
  expect(run.outcome(1)).toBeUndefined();
  await run.play(240, [], ['left']);
  expect(run.outcome(1)).toMatchObject({ type: 'died' });
  expect(await final()).toEqual({
    suddenDeath: true,
    standings: [
      ['Player 1', 0, 1],
      ['Player 2', 0, 1],
    ],
  });
});

test('only those who finish Sudden Death first in the same step share the win', async () => {
  await playMatch(WIDE_FINISH, [], [], []);
  await run.next();
  await run.play(240, [], [], ['right']);
  expect(run.outcome(2)).toBeUndefined();
  expect(await final()).toEqual({
    suddenDeath: true,
    standings: [
      ['Player 1', 750, 1],
      ['Player 2', 750, 1],
      ['Player 3', 750, 3],
    ],
  });
});

test('there is no Sudden Death if only a lower rank is tied', async () => {
  await playMatch(FINISH_OR_PIT, ['right'], ['left'], ['left']);
  run.server.clock.advance(5000);
  expect(await final()).toEqual({
    standings: [
      ['Player 1', 750, 1],
      ['Player 2', 0, 2],
      ['Player 3', 0, 2],
    ],
  });
});

test('there is no Sudden Death for a Player on their own', async () => {
  await playMatch(FINISH_OR_PIT, ['left']);
  run.server.clock.advance(5000);
  expect(await final()).toEqual({ standings: [['Player 1', 0, 1]] });
});

test('a tied Player who leaves is dead, and the last one still has to finish to win', async () => {
  await playMatch(FINISH_OR_PIT, ['left'], ['left']);
  await run.next();
  const [ana, ben] = run.players;
  ben!.disconnect();
  await ana!.session(({ players }) => players[1]!.away === true);
  ana!.send({ type: 'input', step: 3, held: ['right'] });
  await ana!.settled();
  run.server.clock.advance(1000 / 30);
  expect(ana!.hasUnread('session')).toBe(false);
  run.server.clock.advance(4000);
  expect(await final()).toEqual({
    suddenDeath: true,
    standings: [
      ['Player 1', 0, 1],
      ['Player 2', 0, 2],
    ],
  });
});

test('a Player who joins after the last Run only watches, and is never among the winners', async () => {
  await playMatch(FINISH_OR_PIT, ['left'], ['left']);
  await (await run.server.connect()).join(run.code, 'Late');
  await run.players[0]!.session(({ players }) => players.length === 3);
  await run.next();
  expect(Object.keys(run.state.runners)).toEqual(run.ids);
  await run.play(240, ['left'], ['left']);
  expect(await final()).toEqual({
    suddenDeath: true,
    standings: [
      ['Player 1', 0, 1],
      ['Player 2', 0, 1],
      ['Late', 0, 3],
    ],
  });
});

test('a Player who joins after the last Run does not tie with a lone Player without points', async () => {
  await playMatch(FINISH_OR_PIT, ['left']);
  await (await run.server.connect()).join(run.code, 'Late');
  await run.players[0]!.session(({ players }) => players.length === 2);
  run.server.clock.advance(5000);
  expect(await final()).toEqual({
    standings: [
      ['Player 1', 0, 1],
      ['Late', 0, 2],
    ],
  });
});

/** Items can be placed from x = 3 to 14. */
const HALL = drawnMap(['..................', '..................', 'S................F', '##################']);

test('Sudden Death has the Items of the Match, and a Trap Kill in it gives no points', async () => {
  run = await TestRun.start({ map: HALL, players: 2, rounds: 5, build: [{ item: 'spikes', x: 8, y: 2 }] });
  for (let round = 1; round <= 5; round++) {
    if (round > 1) await run.next();
    await run.finish();
  }
  await run.next();
  expect(run.phase).toMatchObject({ suddenDeath: true, items: [{ type: 'spikes', ownerId: run.ids[0] }] });
  await run.play(120, [], ['right']);
  expect(run.outcome(1)).toMatchObject({ type: 'died', trapOwnerIds: [run.ids[0]] });
  await run.finish();
  expect(await final()).toEqual({
    suddenDeath: true,
    standings: [
      ['Player 1', 0, 1],
      ['Player 2', 0, 1],
    ],
  });
});

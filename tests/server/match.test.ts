import { afterEach, expect, test } from 'vitest';
import type { PhaseView, SessionView } from '../../src/shared/protocol.ts';
import { drawnMap } from '../../src/shared/simulation/GameMap.ts';
import type { FakePlayer } from '../support/FakePlayer.ts';
import { TestRun } from '../support/TestRun.ts';

const FLAT = drawnMap(['.......', '.......', 'S.....F', '#######']);

/** The finish is a walk to the right, and the pit a walk to the left. */
const FINISH_OR_PIT = drawnMap(['..........', '...SSS...F', '..########']);

/** With four Players, the first two fall onto the finish together, and the others can walk there. */
const DROP = drawnMap(['....', 'SSSS', '..##', 'FF..', '####']);

/** Standing still leads straight to the finish. */
const FREE_FINISH = drawnMap(['.', 'S', '.', 'F', '#']);

let run: TestRun;
afterEach(() => run.server.stop());

async function phase<N extends PhaseView['name']>(
  player: FakePlayer,
  name: N,
): Promise<Extract<PhaseView, { name: N }>> {
  const session = await player.session((session: SessionView) => session.phase.name === name);
  return session.phase as Extract<PhaseView, { name: N }>;
}

test('falling into the pit kills, and a dead Player stays dead while the others run on', async () => {
  run = await TestRun.start({ map: FINISH_OR_PIT, players: 2 });
  while (!run.outcome(0)) await run.play(2, ['left']);
  expect(run.outcome(0)).toMatchObject({ type: 'died' });
  const died = run.body(0);

  await run.play(60, ['right', 'jump'], ['right']);
  expect(run.body(0)).toEqual(died);
  expect(run.outcome(1)).toMatchObject({ type: 'finished' });
});

test('finishing scores by place, and dying scores nothing', async () => {
  run = await TestRun.start({ map: FINISH_OR_PIT, players: 6 });
  // Everyone starts slightly further right than the one before, so the last one is first.
  await run.play(240, ['left'], ['right'], ['right'], ['right'], ['right'], ['right']);

  const { scores, round, rounds } = await phase(run.players[0]!, 'scores');
  expect([round, rounds]).toEqual([1, 20]);
  expect(scores.map(({ player, place, gained, points, rank }) => [player.name, place, gained, points, rank])).toEqual([
    ['Player 6', 1, 150, 150, 1],
    ['Player 5', 2, 130, 130, 2],
    ['Player 4', 3, 115, 115, 3],
    ['Player 2', 5, 100, 100, 4],
    ['Player 3', 4, 100, 100, 4],
    ['Player 1', undefined, 0, 0, 6],
  ]);
});

test('Players who finish in the same step share the better place', async () => {
  run = await TestRun.start({ map: DROP, players: 4 });
  await run.play(240, [], [], ['left']);
  await run.play(240, [], [], [], ['left']);

  const { scores } = await phase(run.players[0]!, 'scores');
  expect(scores.map(({ player, place, gained }) => [player.name, place, gained])).toEqual([
    ['Player 1', 1, 150],
    ['Player 2', 1, 150],
    ['Player 3', 3, 115],
    ['Player 4', 4, 100],
  ]);
});

test('a Run has no time limit for those who play', async () => {
  run = await TestRun.start({ map: FLAT });
  for (let seconds = 0; seconds < 5 * 60; seconds += 20) await run.play(20 * 60, seconds % 40 ? ['crouch'] : []);
  expect(run.outcome()).toBeUndefined();
  while (!run.outcome()) await run.play(2, ['right']);

  const { scores } = await phase(run.players[0]!, 'scores');
  expect(scores).toMatchObject([{ gained: 150, points: 150 }]);
});

test('a Run ends as soon as the last Player still running leaves', async () => {
  run = await TestRun.start({ map: FINISH_OR_PIT, players: 2 });
  while (!run.outcome(0)) await run.play(2, ['right']);
  const [ana, ben] = run.players;
  ben!.disconnect();
  await ana!.session(({ players }) => players[1]!.away === true);
  run.server.clock.advance(100);
  expect((await phase(ana!, 'scores')).scores).toMatchObject([{ gained: 150 }, { gained: 0 }]);
});

test('points are shown for 5 seconds, then everyone runs again from the start', async () => {
  run = await TestRun.start({ map: FINISH_OR_PIT, players: 2 });
  const start = run.state;
  while (!run.outcome(0) || !run.outcome(1)) await run.play(2, ['left'], ['right']);
  const [ana] = run.players;
  await phase(ana!, 'scores');

  // Skipping to the answer of a pointless message shows that the next Run hasn't begun by then.
  run.server.clock.advance(4900);
  ana!.send({ type: 'create', name: 'Again' });
  await ana!.next('error');
  run.server.clock.advance(100);
  const { scenery } = run.phase;
  expect(await phase(ana!, 'building')).toMatchObject({ round: 2, rounds: 20, scenery });
  run.server.clock.advance(20_000);
  expect(await phase(ana!, 'run')).toEqual({ name: 'run', round: 2, rounds: 20, items: [], map: 'meadow', scenery });
  run.server.clock.advance(34);
  expect((await ana!.next('run')).state).toEqual(start);
});

test('nothing but time moves the scores on', async () => {
  run = await TestRun.start({ map: FREE_FINISH });
  await run.wait(120);
  const [ana] = run.players;
  await phase(ana!, 'scores');
  ana!.send({ type: 'start' });
  ana!.send({ type: 'choose-rounds', rounds: 5 });
  ana!.send({ type: 'input', step: 1, held: ['right'] });
  await ana!.settled();
  const ben = await run.server.connect();
  const { session } = await ben.join(run.code, 'Ben');
  expect(session.phase).toMatchObject({ name: 'scores', round: 1, rounds: 20 });
});

test('a whole Match leads to final standings, then back to the same Lobby to play again', async () => {
  run = await TestRun.start({ map: FINISH_OR_PIT, players: 3, rounds: 5 });
  const [ana] = run.players;
  const { scenery } = run.phase;
  // The first Player wins twice and the third three times. The second always dies.
  for (let round = 1; round <= 5; round++) {
    const early = round <= 2 ? 0 : 2;
    const moves = [0, 1, 2].map((player) => (player === early ? (['right'] as const) : []));
    await run.play(40, ...moves.map((held) => [...held]));
    await run.play(200, ['right'], ['left'], ['right']);
    const { scores, items: _, ...rest } = await phase(ana!, 'scores');
    expect(rest).toEqual({ name: 'scores', round, rounds: 5, map: 'meadow', scenery });
    const first = scores.find(({ place }) => place === 1);
    expect(first).toMatchObject({ player: { id: run.ids[early] }, gained: 150 });
    if (round < 5) await run.next();
  }

  run.server.clock.advance(5000);
  const { standings, ...final } = await phase(ana!, 'final');
  expect(final).toEqual({ name: 'final', map: 'meadow', scenery });
  expect(standings.map(({ player, points, rank }) => [player.name, points, rank])).toEqual([
    ['Player 3', 3 * 150 + 2 * 130, 1],
    ['Player 1', 2 * 150 + 3 * 130, 2],
    ['Player 2', 0, 3],
  ]);

  run.server.clock.advance(10_000);
  const lobby = await ana!.session(({ phase }) => phase.name === 'lobby');
  expect(lobby).toMatchObject({ code: run.code, hostId: run.ids[0], phase: { rounds: 5 } });
  expect(lobby.players).toHaveLength(3);

  // Points start again from nothing.
  await run.playAgain();
  await run.play(240, ['left'], ['left'], ['right']);
  const { scores, round } = await phase(ana!, 'scores');
  expect(round).toBe(1);
  expect(scores.map(({ points }) => points)).toEqual([150, 0, 0]);
});

test('chance never picks the Map of the Match before', async () => {
  // Such luck would always lead to the first Map, which is the Meadow.
  run = await TestRun.start({ map: FINISH_OR_PIT, rounds: 5, random: () => 0 });
  const [ana] = run.players;
  ana!.send({ type: 'choose-map', map: 'sky' });
  for (const expected of ['volcano', 'meadow']) {
    for (let round = 1; round <= 5; round++) {
      await run.play(240, ['right']);
      if (round < 5) await run.next();
    }
    run.server.clock.advance(5000);
    await phase(ana!, 'final');
    run.server.clock.advance(10_000);
    await ana!.session((session) => session.phase.name === 'lobby');
    ana!.send({ type: 'choose-map', map: 'random' });
    await run.playAgain();
    expect(run.phase.map).toBe(expected);
  }
});

import { afterEach, beforeEach, expect, test } from 'vitest';
import type { PhaseView, SessionView } from '../../src/shared/protocol.ts';
import type { ItemType } from '../../src/shared/items/catalogue.ts';
import { drawnMap, type GameMap } from '../../src/shared/simulation/GameMap.ts';
import type { FakePlayer } from '../support/FakePlayer.ts';
import { TestServer } from '../support/TestServer.ts';

/** Room to place Items between the Safe Zones, a finish to walk to on the right and a pit on the left. */
const MAP = drawnMap(['............', '............', '..SSS......F', '..##########']);

/** Long enough for a flamethrower. */
const HALL = drawnMap([
  '..................',
  '..................',
  '..................',
  '..................',
  '..................',
  'S................F',
  '##################',
]);

const ROUNDS = 5;
const SECOND = 1000;
const FEW_MINUTES = 5 * 60 * SECOND;

type PhaseName = PhaseView['name'];

interface Friend {
  name: string;
  player: FakePlayer;
  id: string;
  token: string;
  color: string;
}

let server: TestServer;
let code: string;
let map: GameMap;
let offer: ItemType[];
beforeEach(() => {
  map = MAP;
  offer = ['block', 'plank', 'spikes'];
});
afterEach(() => server.stop());

async function enter(name: string): Promise<Friend & { session: SessionView }> {
  const player = await server.connect();
  const { playerId: id, token, session } = code ? await player.join(code, name) : await player.create(name);
  code = session.code;
  return { name, player, id, token, session, color: session.players.find((one) => one.id === id)!.color };
}

/** Everyone in one Lobby. The first is the Host. */
async function gather(...names: string[]): Promise<Friend[]> {
  server = await TestServer.start({ map, offerFor: () => offer });
  code = '';
  const friends: Friend[] = [];
  for (const name of names) friends.push(await enter(name));
  friends[0]!.player.send({ type: 'choose-rounds', rounds: ROUNDS });
  await friends[0]!.player.settled();
  return friends;
}

/** The next Session update in this phase. */
async function seen<N extends PhaseName>(
  { player }: Friend,
  name: N,
): Promise<SessionView & { phase: Extract<PhaseView, { name: N }> }> {
  return (await player.session(({ phase }) => phase.name === name)) as never;
}

async function start(friends: Friend[]): Promise<void> {
  friends[0]!.player.send({ type: 'start' });
  for (const friend of friends) await seen(friend, 'building');
}

/** Lets the Building Phase pass without anybody placing something. */
async function startRun(friends: Friend[]): Promise<void> {
  server.clock.advance(20 * SECOND);
  for (const friend of friends) await seen(friend, 'run');
}

/** Holds one button for the whole Run. */
async function hold({ player }: Friend, button: 'left' | 'right'): Promise<void> {
  player.send({ type: 'input', step: 1, held: [button] });
  await player.settled();
}

/** Ends the connection, and waits until this friend has seen it. */
async function drop(who: Friend, witness: Friend): Promise<SessionView> {
  who.player.disconnect();
  return witness.player.session(
    ({ players }) => !players.some((player) => player.id === who.id && player.away !== true),
  );
}

/** Ends the last connection of a Session, so nobody is left to see it. */
async function dropLast({ player }: Friend): Promise<void> {
  player.disconnect();
  await player.closed;
  // By the time something sent later is answered, the server knows about it too.
  const later = await server.connect();
  await later.settled();
  later.disconnect();
}

async function comeBack(who: Friend): Promise<SessionView> {
  who.player = await server.connect();
  const { playerId, session } = await who.player.rejoin(code, who.token);
  expect(playerId).toBe(who.id);
  return session;
}

async function runners({ player }: Friend) {
  server.clock.advance(SECOND / 10);
  return (await player.next('run')).state.runners;
}

const pointsOf = (phase: PhaseView): Record<string, number> => {
  if (phase.name !== 'scores' && phase.name !== 'final') throw new Error(`No points in "${phase.name}"`);
  const standings = phase.name === 'scores' ? phase.scores : phase.standings;
  return Object.fromEntries(standings.map(({ player, points }) => [player.name, points]));
};

/** Plays a whole Round in which these Players go these ways, up to its scores. */
async function playRound(friends: Friend[], ...ways: ('left' | 'right')[]): Promise<void> {
  await startRun(friends);
  for (const [index, way] of ways.entries()) await hold(friends[index]!, way);
  server.clock.advance(4 * SECOND);
  for (const friend of friends) await seen(friend, 'scores');
}

// Joining late

test('whoever joins during a Building Phase watches it and its Run, then plays with 0 points', async () => {
  const friends = await gather('Ana');
  const [ana] = friends;
  await start(friends);

  const late = await enter('Late');
  expect(late.session.phase).toMatchObject({ name: 'building', round: 1 });
  late.player.send({ type: 'place', item: 'block', x: 8, y: 0, rotation: 0 });
  expect((await late.player.next('error')).code).toBe('invalid-message');

  await startRun([ana!, late]);
  await hold(ana!, 'right');
  expect(Object.keys(await runners(late))).toEqual([ana!.id]);
  server.clock.advance(4 * SECOND);
  expect(pointsOf((await seen(late, 'scores')).phase)).toEqual({ Ana: 150, Late: 0 });

  server.clock.advance(5 * SECOND);
  expect((await late.player.next('offer')).items).toHaveLength(3);
  await startRun([ana!, late]);
  expect(Object.keys(await runners(late)).sort()).toEqual([ana!.id, late.id].sort());
});

test('whoever joins during a Run or the scores plays from the next Building Phase', async () => {
  const friends = await gather('Ana', 'Ben');
  const [ana, ben] = friends;
  await start(friends);
  await startRun(friends);
  const third = await enter('During the Run');
  expect(third.session.phase.name).toBe('run');
  expect(Object.keys(await runners(third)).sort()).toEqual([ana!.id, ben!.id].sort());

  await hold(ana!, 'right');
  await hold(ben!, 'left');
  server.clock.advance(4 * SECOND);
  await seen(third, 'scores');
  const fourth = await enter('In the scores');
  expect(fourth.session.phase.name).toBe('scores');

  server.clock.advance(5 * SECOND);
  for (const { player } of [third, fourth]) expect((await player.next('offer')).items).toHaveLength(3);
  await startRun([third, fourth]);
  expect(Object.keys(await runners(fourth))).toHaveLength(4);
});

test('a place that is kept for a disconnected Player counts as taken', async () => {
  const friends = await gather(...Array.from({ length: 10 }, (_, index) => `Player ${index + 1}`));
  await start(friends);
  await drop(friends[4]!, friends[0]!);

  const late = await server.connect();
  late.send({ type: 'join', code, name: 'Late' });
  expect((await late.next('error')).code).toBe('session-full');
  expect((await comeBack(friends[4]!)).players).toHaveLength(10);
});

// Leaving and returning, in every phase

test('Lobby: whoever leaves gives up their place, and gets it back with their name and colour', async () => {
  const [ana, ben, cai] = await gather('Ana', 'Ben', 'Cai');
  const after = await drop(ben!, ana!);
  expect(after.players.map(({ name }) => name)).toEqual(['Ana', 'Cai']);

  const { players } = await comeBack(ben!);
  expect(players).toContainEqual({ id: ben!.id, name: 'Ben', color: ben!.color });
  expect((await cai!.player.session(({ players }) => players.length === 3)).hostId).toBe(ana!.id);
});

test('Lobby: a name or the last place that was taken in the meantime is not given back', async () => {
  const [ana, ben] = await gather('Ana', 'Ben');
  await drop(ben!, ana!);
  const other = await enter('ben');
  const returning = await server.connect();
  returning.send({ type: 'rejoin', code, token: ben!.token });
  expect((await returning.next('error')).code).toBe('name-taken');

  await drop(other, ana!);
  for (let number = 2; number <= 10; number++) await enter(`Player ${number}`);
  returning.send({ type: 'rejoin', code, token: ben!.token });
  expect((await returning.next('error')).code).toBe('session-full');
});

test('Building Phase: a returning Player gets the same Offer, and runs in this Round', async () => {
  const friends = await gather('Ana', 'Ben');
  const [ana, ben] = friends;
  await start(friends);
  const { players } = await drop(ben!, ana!);
  expect(players).toContainEqual({ id: ben!.id, name: 'Ben', color: ben!.color, away: true });

  const session = await comeBack(ben!);
  expect(session.phase.name).toBe('building');
  expect(session.players).toContainEqual({ id: ben!.id, name: 'Ben', color: ben!.color });
  expect((await ben!.player.next('offer')).items).toEqual(['block', 'plank', 'spikes']);
  ben!.player.send({ type: 'place', item: 'block', x: 8, y: 0, rotation: 0 });
  expect((await seen(ben!, 'building')).phase.placed).toEqual([ben!.id]);

  // Returning again doesn't lead to a second Item.
  await drop(ben!, ana!);
  await comeBack(ben!);
  await ben!.player.settled();
  expect(ben!.player.hasUnread('offer')).toBe(false);

  await startRun(friends);
  expect((await runners(ana!))[ben!.id]!.outcome).toBeUndefined();
});

test('Building Phase: whoever is still away when it ends takes no part in the Run', async () => {
  const friends = await gather('Ana', 'Ben');
  const [ana, ben] = friends;
  await start(friends);
  await drop(ben!, ana!);
  // Nobody waits for Ben, so the phase is over at once.
  ana!.player.send({ type: 'place', item: 'block', x: 8, y: 0, rotation: 0 });
  await seen(ana!, 'run');
  expect(Object.keys(await runners(ana!))).toEqual([ana!.id]);

  expect((await comeBack(ben!)).phase.name).toBe('run');
  expect(Object.keys(await runners(ben!))).toEqual([ana!.id]);
});

test('Run: a disconnected Player is dead, and only watches after returning', async () => {
  const friends = await gather('Ana', 'Ben');
  const [ana, ben] = friends;
  await start(friends);
  await startRun(friends);
  await drop(ben!, ana!);
  expect((await runners(ana!))[ben!.id]!.outcome).toMatchObject({ type: 'died' });

  expect((await comeBack(ben!)).phase.name).toBe('run');
  await hold(ben!, 'right');
  const { [ben!.id]: before } = await runners(ben!);
  expect((await runners(ben!))[ben!.id]).toEqual(before);

  // Once Ana has died too, nobody is left to wait for.
  await hold(ana!, 'left');
  server.clock.advance(4 * SECOND);
  expect(pointsOf((await seen(ben!, 'scores')).phase)).toEqual({ Ana: 0, Ben: 0 });
  server.clock.advance(5 * SECOND);
  await ben!.player.next('offer');
});

test('Run: a Player who finished before disconnecting keeps the points', async () => {
  const friends = await gather('Ana', 'Ben');
  const [ana, ben] = friends;
  await start(friends);
  await startRun(friends);
  await hold(ben!, 'right');
  server.clock.advance(4 * SECOND);
  await drop(ben!, ana!);
  await hold(ana!, 'left');
  server.clock.advance(4 * SECOND);
  expect(pointsOf((await seen(ana!, 'scores')).phase)).toEqual({ Ana: 0, Ben: 150 });
});

test('Run: a Trap Kill still gives points after the Player who died has disconnected', async () => {
  const friends = await gather('Ana', 'Ben');
  const [ana, ben] = friends;
  await start(friends);
  // On the way from the start to the finish.
  ana!.player.send({ type: 'place', item: 'spikes', x: 7, y: 2, rotation: 0 });
  await seen(ben!, 'building');
  await startRun(friends);
  await hold(ben!, 'right');
  server.clock.advance(3 * SECOND);
  const { state } = await ana!.player.next('run', ({ state }) => state.runners[ben!.id]!.outcome !== undefined);
  expect(state.runners[ben!.id]!.outcome).toMatchObject({ type: 'died', trapOwnerIds: [ana!.id] });

  await drop(ben!, ana!);
  await hold(ana!, 'left');
  server.clock.advance(4 * SECOND);
  expect(pointsOf((await seen(ana!, 'scores')).phase)).toEqual({ Ana: 20, Ben: 0 });
});

test('Run: both owners of a Combo get their share after disconnecting', async () => {
  map = HALL;
  offer = ['fan', 'fireplace', 'block'];
  const friends = await gather('Ana', 'Ben', 'Cai');
  const [ana, ben, cai] = friends;
  await start(friends);
  // A flamethrower along the floor, which nobody can pass.
  ana!.player.send({ type: 'place', item: 'fan', x: 12, y: 5, rotation: 3 });
  await seen(cai!, 'building');
  ben!.player.send({ type: 'place', item: 'fireplace', x: 12, y: 3, rotation: 0 });
  await seen(cai!, 'building');
  // Ana misses the whole Run, and Ben is dead before the fire burns.
  await drop(ana!, cai!);
  await startRun([ben!, cai!]);
  await drop(ben!, cai!);
  await hold(cai!, 'right');
  server.clock.advance(5 * SECOND);
  const { state } = await cai!.player.next('run', ({ state }) => state.runners[cai!.id]!.outcome !== undefined);
  expect(state.runners[cai!.id]!.outcome).toMatchObject({ type: 'died', trapOwnerIds: [ana!.id, ben!.id] });
  expect(Object.keys(state.runners)).not.toContain(ana!.id);
  expect(pointsOf((await seen(cai!, 'scores')).phase)).toEqual({ Ana: 10, Ben: 10, Cai: 0 });
  expect(pointsOf((await comeBack(ana!)).phase)).toEqual({ Ana: 10, Ben: 10, Cai: 0 });
});

test('scores: a Player returns to the same points, and plays on', async () => {
  const friends = await gather('Ana', 'Ben');
  const [ana, ben] = friends;
  await start(friends);
  await playRound(friends, 'left', 'right');
  await drop(ben!, ana!);
  expect(pointsOf((await comeBack(ben!)).phase)).toEqual({ Ana: 0, Ben: 150 });

  server.clock.advance(5 * SECOND);
  await seen(ben!, 'building');
  await playRound(friends, 'left', 'right');
  await drop(ben!, ana!);
  // A whole Round later the points are still there.
  server.clock.advance(5 * SECOND);
  await seen(ana!, 'building');
  await startRun([ana!]);
  await hold(ana!, 'left');
  server.clock.advance(4 * SECOND);
  expect(pointsOf((await seen(ana!, 'scores')).phase)).toEqual({ Ana: 0, Ben: 300 });
  expect(pointsOf((await comeBack(ben!)).phase)).toEqual({ Ana: 0, Ben: 300 });
});

/** Plays every Round, so that the scores of the last one are shown. */
async function playMatch(friends: Friend[], ...ways: ('left' | 'right')[]): Promise<void> {
  await start(friends);
  for (let round = 1; round <= ROUNDS; round++) {
    if (round > 1) {
      server.clock.advance(5 * SECOND);
      for (const friend of friends) await seen(friend, 'building');
    }
    await playRound(friends, ...ways);
  }
}

test('Sudden Death: a tied Player who disconnects is dead, and sees who wins after returning', async () => {
  const friends = await gather('Ana', 'Ben');
  const [ana, ben] = friends;
  await playMatch(friends, 'left', 'left');
  server.clock.advance(5 * SECOND);
  expect((await seen(ana!, 'run')).phase.suddenDeath).toBe(true);
  await drop(ben!, ana!);
  expect((await comeBack(ben!)).phase).toMatchObject({ name: 'run', suddenDeath: true });
  expect((await runners(ben!))[ben!.id]!.outcome).toMatchObject({ type: 'died' });

  ana!.player.send({ type: 'input', step: 10, held: ['right'] });
  await ana!.player.settled();
  server.clock.advance(4 * SECOND);
  const { phase } = await seen(ben!, 'final');
  expect(phase.standings.map(({ player, rank }) => [player.name, rank])).toEqual([
    ['Ana', 1],
    ['Ben', 2],
  ]);
});

test('Sudden Death: a tied Player who is away when it begins still shares the win if nobody finishes', async () => {
  const friends = await gather('Ana', 'Ben');
  const [ana, ben] = friends;
  await playMatch(friends, 'left', 'left');
  await drop(ben!, ana!);
  server.clock.advance(5 * SECOND);
  await seen(ana!, 'run');
  expect((await runners(ana!))[ben!.id]!.outcome).toMatchObject({ type: 'died' });
  ana!.player.send({ type: 'input', step: 10, held: ['left'] });
  await ana!.player.settled();
  server.clock.advance(4 * SECOND);
  expect((await seen(ana!, 'final')).phase.standings.map(({ rank }) => rank)).toEqual([1, 1]);
});

test('final standings: places are kept until the Lobby, which only has those who are there', async () => {
  const friends = await gather('Ana', 'Ben', 'Cai');
  const [ana, ben, cai] = friends;
  await playMatch(friends, 'left', 'right', 'left');
  server.clock.advance(5 * SECOND);
  await seen(ana!, 'final');
  await drop(ben!, ana!);
  expect(pointsOf((await comeBack(ben!)).phase)).toEqual({ Ana: 0, Ben: 750, Cai: 0 });

  await drop(cai!, ana!);
  server.clock.advance(10 * SECOND);
  expect((await seen(ben!, 'lobby')).players.map(({ name }) => name)).toEqual(['Ana', 'Ben']);
  expect((await comeBack(cai!)).players.map(({ name }) => name)).toEqual(['Ana', 'Ben', 'Cai']);
});

test('whoever is away when a Match ends has no place, points or part in the next one', async () => {
  const names = Array.from({ length: 10 }, (_, index) => `Player ${index + 1}`);
  const friends = await gather(...names);
  const [host, away] = friends;
  await playMatch(friends, 'left', 'right', ...Array<'left'>(8).fill('left'));
  await drop(away!, host!);
  server.clock.advance(5 * SECOND);
  await seen(host!, 'final');
  server.clock.advance(10 * SECOND);
  expect((await seen(host!, 'lobby')).players).toHaveLength(9);

  // The place is free, but only until someone takes it.
  const tenth = await enter('New');
  const returning = await server.connect();
  returning.send({ type: 'rejoin', code, token: away!.token });
  expect((await returning.next('error')).code).toBe('session-full');

  const present = [host!, ...friends.slice(2), tenth];
  await start(present);
  await startRun(present);
  expect(Object.keys(await runners(host!)).sort()).toEqual(present.map(({ id }) => id).sort());
  server.clock.advance(90 * SECOND);
  expect(new Set(Object.values(pointsOf((await seen(host!, 'scores')).phase)))).toEqual(new Set([0]));
});

// The secret token

test('nobody else ever sees a token, and a name alone does not give a place back', async () => {
  const friends = await gather('Ana', 'Ben');
  const [ana, ben] = friends;
  await start(friends);
  await startRun(friends);
  await drop(ben!, ana!);
  const thief = await server.connect();
  thief.send({ type: 'join', code, name: 'Ben' });
  expect((await thief.next('error')).code).toBe('name-taken');
  for (const token of ['', 'Ben', ben!.id, `${ben!.token}0`]) {
    thief.send({ type: 'rejoin', code, token });
    expect((await thief.next('error')).code).toBe('token-unknown');
  }
  await comeBack(ben!);
  await runners(ana!);

  expect(ana!.token).not.toBe(ben!.token);
  expect(ana!.player.received.join()).not.toContain(ben!.token);
  expect(ben!.player.received.join()).not.toContain(ana!.token);
  expect(thief.received.join()).not.toContain(ben!.token);
});

test('a second connection with the same token takes over, without the Player leaving', async () => {
  const friends = await gather('Ana', 'Ben');
  const [ana, ben] = friends;
  await start(friends);
  await startRun(friends);
  const first = ben!.player;
  await comeBack(ben!);

  await first.next('replaced');
  expect(await first.closed).toBe(1000);
  await ben!.player.settled();
  const { [ben!.id]: runner } = await runners(ana!);
  expect(runner!.outcome).toBeUndefined();

  // The new connection is the one that moves the Player.
  ben!.player.send({ type: 'input', step: 7, held: ['right'] });
  await ben!.player.settled();
  server.clock.advance(SECOND);
  const { state } = await ana!.player.next('run', ({ state }) => state.step > 60);
  expect(state.runners[ben!.id]!.body.x).toBeGreaterThan(runner!.body.x + 1);
  expect(state.runners[ana!.id]!.outcome).toBeUndefined();
});

test('a Player whose connection is taken over lets go of what they held', async () => {
  const friends = await gather('Ana', 'Ben');
  const [ana, ben] = friends;
  await start(friends);
  await startRun(friends);
  await hold(ben!, 'right');
  server.clock.advance(SECOND / 2);
  await comeBack(ben!);
  server.clock.advance(SECOND / 2);
  const at = async (step: number) =>
    (await ana!.player.next('run', ({ state }) => state.step >= step)).state.runners[ben!.id]!;
  const slowedDown = await at(56);
  server.clock.advance(SECOND);
  const later = await at(110);
  expect(later.outcome).toBeUndefined();
  expect(later.body.x).toBeCloseTo(slowedDown.body.x, 2);
});

test('whoever has a place already cannot rejoin over the same connection', async () => {
  const [ana] = await gather('Ana');
  ana!.player.send({ type: 'rejoin', code, token: ana!.token });
  expect((await ana!.player.next('error')).code).toBe('invalid-message');
});

// The Host

test('the longest-present connected Player becomes Host, and keeps the role when the old Host returns', async () => {
  const friends = await gather('Ana', 'Ben', 'Cai');
  const [ana, ben, cai] = friends;
  await start(friends);
  await drop(ben!, cai!);
  await comeBack(ben!);

  // Cai has been here for longer than Ben, who was away.
  expect((await drop(ana!, cai!)).hostId).toBe(cai!.id);
  expect((await comeBack(ana!)).hostId).toBe(cai!.id);
  expect((await drop(cai!, ana!)).hostId).toBe(ben!.id);
});

test('whoever comes first to a Session without anyone connected becomes its Host', async () => {
  const friends = await gather('Ana', 'Ben');
  const [ana, ben] = friends;
  await start(friends);
  await drop(ben!, ana!);
  await dropLast(ana!);

  expect((await comeBack(ben!)).hostId).toBe(ben!.id);
  expect((await comeBack(ana!)).hostId).toBe(ben!.id);
});

// Sessions that nobody is in

test.each<['lobby' | 'building' | 'run']>([['lobby'], ['building'], ['run']])(
  'a Session that everyone left during "%s" waits a few minutes, then is gone',
  async (phase) => {
    const [ana] = await gather('Ana');
    if (phase !== 'lobby') await start([ana!]);
    if (phase === 'run') await startRun([ana!]);
    await dropLast(ana!);
    server.clock.advance(60 * SECOND);
    expect((await comeBack(ana!)).hostId).toBe(ana!.id);

    // Being back starts the wait anew.
    server.clock.advance(FEW_MINUTES);
    await dropLast(ana!);
    server.clock.advance(60 * SECOND);
    await comeBack(ana!);

    await dropLast(ana!);
    server.clock.advance(FEW_MINUTES);
    const returning = await server.connect();
    returning.send({ type: 'rejoin', code, token: ana!.token });
    expect((await returning.next('error')).code).toBe('session-not-found');
  },
);

test('a Match waits while everyone is away, and goes on with their Items and points', async () => {
  const friends = await gather('Ana', 'Ben');
  const [ana, ben] = friends;
  await start(friends);
  await playRound(friends, 'left', 'right');
  await drop(ana!, ben!);
  await dropLast(ben!);
  // Enough for several Rounds.
  server.clock.advance(150 * SECOND);

  const returned = await comeBack(ben!);
  expect(pointsOf(returned.phase)).toEqual({ Ana: 0, Ben: 150 });
  expect((await seen(ben!, 'building')).phase.round).toBe(2);
  expect((await ben!.player.next('offer')).items).toHaveLength(3);
  await comeBack(ana!);
  expect((await ana!.player.next('offer')).items).toHaveLength(3);

  // Again, but in the Building Phase.
  ben!.player.send({ type: 'place', item: 'block', x: 8, y: 0, rotation: 0 });
  await seen(ana!, 'building');
  await drop(ben!, ana!);
  await dropLast(ana!);
  server.clock.advance(150 * SECOND);
  expect((await comeBack(ben!)).phase).toMatchObject({ name: 'building', round: 2 });
  expect((await seen(ben!, 'run')).phase).toMatchObject({ round: 2, items: [{ type: 'block' }] });
  expect((await runners(ben!))[ben!.id]!.outcome).toBeUndefined();

  // And in the Run, which nobody survives.
  await dropLast(ben!);
  server.clock.advance(150 * SECOND);
  expect((await comeBack(ben!)).phase).toMatchObject({ name: 'run', round: 2 });
  expect(pointsOf((await seen(ben!, 'scores')).phase)).toEqual({ Ana: 0, Ben: 150 });
  server.clock.advance(5 * SECOND);
  expect((await seen(ben!, 'building')).phase.round).toBe(3);
});

test('a Match that waits for anyone goes on with someone new, too', async () => {
  const [ana] = await gather('Ana');
  await start([ana!]);
  await playRound([ana!], 'left');
  await dropLast(ana!);
  server.clock.advance(60 * SECOND);
  const late = await enter('Late');
  expect((await seen(late, 'building')).phase.round).toBe(2);
  expect((await late.player.next('offer')).items).toHaveLength(3);
});

test.each<['scores' | 'run' | 'final', 'run' | 'final' | 'lobby']>([
  ['scores', 'run'],
  ['run', 'final'],
  ['final', 'lobby'],
])(
  'when everyone leaves after the last Run, in "%s", the Match goes on to "%s" for whoever returns',
  async (phase, next) => {
    const friends = await gather('Ana', 'Ben');
    const [ana, ben] = friends;
    // A tie leads to Sudden Death, which is the "run" here.
    await playMatch(friends, 'left', phase === 'final' ? 'right' : 'left');
    if (phase !== 'scores') {
      server.clock.advance(5 * SECOND);
      for (const friend of friends) await seen(friend, phase);
    }
    await drop(ana!, ben!);
    await dropLast(ben!);
    server.clock.advance(60 * SECOND);
    expect((await comeBack(ben!)).phase.name).toBe(phase);
    const session = await seen(ben!, next);
    expect(session.hostId).toBe(ben!.id);
    // Only the Lobby has nobody who is away.
    expect(session.players.map(({ name }) => name)).toEqual(next === 'lobby' ? ['Ben'] : ['Ana', 'Ben']);

    await dropLast(ben!);
    server.clock.advance(FEW_MINUTES);
    const returning = await server.connect();
    returning.send({ type: 'rejoin', code, token: ben!.token });
    expect((await returning.next('error')).code).toBe('session-not-found');
  },
);

test('a Player alone who reloads the page in the Building Phase still gets to place their Item', async () => {
  const [ana] = await gather('Ana');
  await start([ana!]);
  await dropLast(ana!);
  expect((await comeBack(ana!)).phase).toMatchObject({ name: 'building', round: 1 });
  await ana!.player.next('offer');
});

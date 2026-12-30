/**
 * PROTOTYPE. Takes the same screenshots of the game in any art style, with a made-up server so that every
 * style shows exactly the same moments:
 *
 *     node prototypes/art-styles/screenshots.ts <style | current> [output directory]
 */
import { mkdir, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, type WebSocketRoute } from '@playwright/test';
import sirv from 'sirv';
import { build } from 'vite';
import { PLAYER_COLORS } from '../../src/server/playerColors.ts';
import type { PlacedItem, Rotation } from '../../src/shared/items/Item.ts';
import type { ItemType } from '../../src/shared/items/catalogue.ts';
import { canPlace } from '../../src/shared/items/placing.ts';
import type { PhaseView, PlayerView, RoundScore, ServerMessage, SessionView } from '../../src/shared/protocol.ts';
import { FIRST_MAP } from '../../src/shared/simulation/firstMap.ts';
import { bodyAt, type Body } from '../../src/shared/simulation/movement.ts';
import type { Outcome, Runner, RunState } from '../../src/shared/simulation/run.ts';

const [style = 'current', output = `prototypes/art-styles/screenshots/${style}`] = process.argv.slice(2);
if (style !== 'current') process.env.LANKA_STYLE = style;
const { default: viteConfig } = await import('../../vite.config.ts');

const names = ['Ana', 'Ben', 'Chloe', 'Dan', 'Eva', 'Filip', 'Greta', 'Hugo'];
const players: PlayerView[] = names.map((name, i) => ({ id: name, name, color: PLAYER_COLORS[i]! }));

const items: PlacedItem[] = [];
function put(type: ItemType, x: number, y: number, rotation: Rotation = 0): void {
  const item = { id: `item-${items.length}`, type, x, y, rotation, ownerId: names[items.length % names.length]! };
  if (!canPlace(FIRST_MAP, items, item)) throw new Error(`${type} can't be placed at ${x}, ${y}`);
  items.push(item);
}
put('saw', 12, 11);
put('spikes', 21, 8);
put('spikes', 22, 8);
put('fireplace', 24, 13);
put('fan', 25, 14, 1);
put('spring', 13, 20);
put('ice', 33, 12);
put('movingPlatform', 12, 17);
put('crumblingPlatform', 34, 20);
put('plank', 25, 9);
put('block', 9, 11);
put('block', 9, 12);
put('fan', 20, 22);
put('saw', 37, 7, 1);
put('spikes', 32, 19);
put('fireplace', 28, 7);
put('plank', 16, 13, 1);
put('spikes', 23, 20, 3);
const onMap = [...items];
put('bomb', 35, 15);
const building = [...items];

const session = (phase: PhaseView): SessionView => ({ code: 'KRTW', hostId: 'Ana', players, phase });
const round = { round: 7, rounds: 10 };

const at = (x: number, y: number, change: Partial<Body> = {}, outcome?: Outcome): Runner => ({
  body: { ...bodyAt(x, y), ...change },
  ...(outcome && { outcome }),
});
const ground = { grounded: true };
/** While the fires burn. */
const STEP = 150;
const running: Record<string, Runner> = {
  Ana: at(16.6, 9.2, { vx: 9, vy: -9 }),
  Ben: at(5.2, 18, { ...ground, vx: 9 }),
  Chloe: at(19.2, 9, { ...ground, vx: 9 }),
  Dan: at(30.4, 7, ground),
  Eva: at(9.4, 20.4, { slidingOn: -1, vy: 3 }),
  Filip: at(38.2, 12, { ...ground, crouched: true }),
  Greta: at(14.2, 10.2, { vy: 5 }),
  Hugo: at(43.4, 18, { ...ground, vx: 4 }),
};
const remembered = Object.fromEntries(
  onMap.filter(({ type }) => type === 'spring' || type === 'crumblingPlatform').map(({ id, type }) => [id, type === 'spring' ? null : STEP]),
);
const run = (step: number, changes: Record<string, Runner> = {}): ServerMessage => {
  const state: RunState = { step, runners: { ...running, ...changes }, items: remembered };
  return { type: 'run', state, newestInput: 0 };
};

const gains = [
  [170, 2, 2], [115, 0, 3], [40, 2], [100, 0, 5], [100, 0, 4], [20, 1], [0, 0], [150, 0, 1],
] as const;
const totals = [720, 655, 610, 540, 415, 380, 260, 145];
const scores: RoundScore[] = players.map((player, i) => {
  const [gained, kills, place] = gains[i]!;
  return { player, points: totals[i]!, rank: i + 1, gained, kills, ...(place && { place }) };
});

const page = join(tmpdir(), `lanka-style-${style}-${process.pid}`);
await build({ ...viteConfig, configFile: false, logLevel: 'warn', build: { ...viteConfig.build, outDir: page } });
const server = createServer(sirv(page));
await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
const { port } = server.address() as { port: number };
await mkdir(output, { recursive: true });

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
const errors: string[] = [];
tab.on('pageerror', (error) => errors.push(error.stack ?? error.message));
tab.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

let socket!: WebSocketRoute;
const send = (message: ServerMessage) => socket.send(JSON.stringify(message));
await tab.routeWebSocket('**/ws', (route) => {
  socket = route;
  route.onMessage((data) => {
    if (JSON.parse(String(data)).type !== 'create') return;
    send({ type: 'joined', playerId: 'Ana', token: 'token', session: session({ name: 'lobby', rounds: 10 }) });
  });
});
const shoot = async (name: string) => {
  await tab.screenshot({ path: resolve(output, `${name}.png`) });
  console.log(`${output}/${name}.png`);
};

try {
  // Time stands still for the shots during a Run.
  await tab.clock.install();
  await tab.goto(`http://127.0.0.1:${port}`);
  await tab.getByLabel('Your name').fill('Ana');
  await tab.evaluate(() => document.fonts.ready);
  await shoot('1-home');
  await tab.getByRole('button', { name: 'Create a Session' }).click();
  await tab.getByText('KRTW').first().waitFor();
  await shoot('2-lobby');

  send({ type: 'session', session: session({ name: 'building', ...round, items: building, msLeft: 14_000, placed: ['Ben'] }) });
  send({ type: 'offer', items: ['saw', 'fireplace', 'movingPlatform'] });
  await tab.locator('.offer img[src]').nth(2).waitFor();
  await tab.waitForTimeout(500);
  await shoot('3-building');

  await tab.clock.pauseAt((await tab.evaluate(() => Date.now())) + 1000);
  send({ type: 'session', session: session({ name: 'run', ...round, items: onMap }) });
  send(run(STEP - 6));
  await tab.waitForTimeout(100);
  await tab.clock.runFor(120);
  // One Player dies, and another finishes.
  send(run(STEP + 2, {
    Greta: at(14.2, 10.8, {}, { type: 'died', step: STEP, trapOwnerIds: ['Ana'] }),
    Hugo: at(43.6, 18, ground, { type: 'finished', step: STEP }),
  }));
  await tab.waitForTimeout(100);
  await tab.clock.runFor(260);
  await tab.waitForTimeout(300);
  await shoot('4-run');

  send({ type: 'session', session: session({ name: 'scores', ...round, items: onMap, scores }) });
  await tab.waitForTimeout(100);
  await tab.clock.runFor(1500);
  await tab.waitForTimeout(300);
  await shoot('5-scores');
} finally {
  await browser.close();
  server.close();
  await rm(page, { recursive: true, force: true });
}
if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
}

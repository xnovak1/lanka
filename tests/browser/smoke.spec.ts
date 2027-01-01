import type { Page } from '@playwright/test';
import { PLAYER_COLORS } from '../../src/server/playerColors.ts';
import { meadow } from '../../src/shared/maps/meadow.ts';
import { findColor, GAME } from './findColor.ts';
import { expect, test } from './fixtures.ts';

/** Moves the mouse to the middle of a cell of the Meadow. Returns where that is on the page. */
async function moveToCell(page: Page, x: number, y: number): Promise<readonly [number, number]> {
  const map = (await page.locator(GAME).boundingBox())!;
  const position = [
    map.x + ((x + 0.5) * map.width) / meadow.width,
    map.y + ((y + 0.5) * map.height) / meadow.height,
  ] as const;
  await page.mouse.move(...position);
  return position;
}

async function clickCell(page: Page, x: number, y: number): Promise<void> {
  await page.mouse.click(...(await moveToCell(page, x, y)));
}

test('two Players meet in a Session and play a Round of a Match', async ({ server, openPage }) => {
  // Two games at once are too slow with WebGL on GitHub's machines. The other tests do use it.
  const open = (url?: string) => openPage(url, { webGL: false });
  const host = await open();
  // Silence is remembered on the next visit.
  const mute = host.getByRole('button', { name: 'Mute' });
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
  await mute.click();
  await host.reload();
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'false');

  await host.getByRole('button', { name: 'Create a Session' }).click();
  await expect(host.getByRole('alert')).toHaveText('Type your name first.');
  await host.getByLabel('Your name').fill('<b>Ana</b>');
  await host.getByRole('button', { name: 'Create a Session' }).click();
  // The name is shown as typed, not as HTML.
  await expect(host.getByRole('listitem')).toHaveText(['<b>Ana</b>HostYou']);

  const link = await host.getByLabel('Link to this Session').inputValue();
  const friend = await open(link);
  await friend.getByLabel('Your name').fill('<B>ana</B>');
  await friend.getByRole('button', { name: 'Join' }).click();
  await expect(friend.getByRole('alert')).toContainText('already has that name');
  await friend.getByLabel('Your name').fill('Ben');
  await friend.getByLabel('Your name').press('Enter');

  await expect(friend.getByRole('listitem')).toHaveText(['<b>Ana</b>Host', 'BenYou']);
  await expect(host.getByRole('listitem')).toHaveText(['<b>Ana</b>HostYou', 'BenRemove']);
  await expect(friend.getByRole('button', { name: 'Start the Match' })).toBeHidden();

  await expect(host.getByLabel('Rounds')).toHaveValue('20');
  await expect(friend.getByLabel('Rounds')).toBeDisabled();
  await host.getByLabel('Rounds').selectOption('5');
  await expect(friend.getByLabel('Rounds')).toHaveValue('5');

  // Everyone sees which Map the Host chooses.
  const maps = (page: Page) => page.getByRole('group', { name: 'Map' });
  await expect(maps(host).locator('canvas')).toHaveCount(8);
  await expect(maps(friend).getByRole('button', { name: 'Random' })).toBeDisabled();
  for (const name of ['Random', 'Sun Temple', 'Meadow']) {
    await maps(host).getByRole('button', { name }).click();
    await expect(maps(friend).getByRole('button', { name, pressed: true })).toBeVisible();
    await expect(maps(friend).getByRole('button', { pressed: true })).toHaveCount(1);
  }

  await host.getByRole('button', { name: 'Start the Match' }).click();
  for (const page of [host, friend]) await expect(page.locator(GAME)).toBeVisible();

  // The mute button is beside the Map, so that Items can be placed everywhere on it.
  const [map, button] = [(await host.locator(GAME).boundingBox())!, (await mute.boundingBox())!];
  expect(map.x + map.width).toBeLessThanOrEqual(button.x);
  expect(button.x + button.width).toBeLessThanOrEqual(host.viewportSize()!.width);

  // Both choose an Item and place it in mid-air. A click on cells that are taken does nothing.
  const instruction = (page: Page) => page.getByRole('status');
  const pickUp = async (page: Page) => {
    await expect(instruction(page)).toContainText('Choose an Item');
    await expect(page.getByRole('timer')).toHaveText(/^(20|1\d)$/);
    await page.locator('.offer button').first().click();
    await expect(instruction(page)).toContainText('click to place it');
  };
  await pickUp(host);
  await host.keyboard.press('Escape');
  await pickUp(host);

  // The friend sees where the Host holds it, and nothing once the Host puts it back.
  const where = async (page: Page, player: number) => (await findColor(page, PLAYER_COLORS[player]!))?.x ?? 0;
  for (const x of [15, 30]) {
    await moveToCell(host, x, 4);
    await expect.poll(async () => Math.abs((await where(friend, 0)) - (x + 0.5) / meadow.width)).toBeLessThan(0.02);
  }
  await host.keyboard.press('Escape');
  await expect.poll(() => where(friend, 0)).toBe(0);
  await pickUp(host);
  await clickCell(host, 20, 4);
  await expect(instruction(host)).toContainText('Placed!');

  await pickUp(friend);
  await clickCell(friend, 20, 4);
  await friend.keyboard.press('r');
  await clickCell(friend, 26, 4);
  for (const page of [host, friend]) await expect(page.getByRole('timer')).toBeHidden();

  for (const page of [host, friend]) {
    for (const player of [0, 1]) await expect.poll(() => where(page, player)).toBeGreaterThan(0);
  }

  // The Host crouches, which the friend sees as a lower body.
  const heightOfHost = async () => (await findColor(friend, PLAYER_COLORS[0]!))?.y ?? 0;
  const standing = await heightOfHost();
  await host.keyboard.down('ArrowDown');
  await expect.poll(heightOfHost).toBeGreaterThan(standing + 0.005);
  await host.keyboard.up('ArrowDown');

  // The Host walks, which both of them see, while the friend stays at the start.
  const [hostStart, friendStart] = [await where(host, 0), await where(friend, 1)];
  await host.keyboard.down('ArrowRight');
  for (const page of [host, friend]) {
    await expect.poll(() => where(page, 0)).toBeGreaterThan(hostStart + 0.02);
  }
  // On their own page the friend is drawn in front, so the Host can't cover them.
  expect(await where(friend, 1)).toBeCloseTo(friendStart, 2);

  // Walking on leads into the pit. The Run lasts until the friend has died too.
  await expect(host.getByRole('status')).toContainText('You died');
  await host.keyboard.up('ArrowRight');
  await expect.poll(() => where(friend, 0)).toBe(0);
  await expect(friend.getByText('You died')).toBeHidden();
  await friend.keyboard.down('KeyD');
  for (const page of [host, friend]) {
    await expect(page.getByRole('heading', { name: 'Round 1 of 5' })).toBeVisible();
    await expect(page.getByRole('row', { name: '<b>Ana</b>' })).toContainText('Not finished');
    // Everyone's own row is gold, whichever row it is: its dark text can't be read on anything else.
    for (const cell of await page.locator('.own td').all()) {
      await expect(cell).toHaveCSS('background-color', 'rgb(255, 211, 107)');
    }
  }
  await friend.keyboard.up('KeyD');

  // Then both begin the next Round at the start.
  for (const page of [host, friend]) {
    await expect(page.getByText('Round 2 of 5')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('table')).toBeHidden();
    await pickUp(page);
  }
  await clickCell(host, 20, 7);
  await clickCell(friend, 26, 7);
  for (const page of [host, friend]) {
    await expect.poll(() => where(page, 0)).toBeCloseTo(hostStart, 2);
  }

  // A network drop: the friend's page says so, and returns by itself.
  await friend.context().setOffline(true);
  await expect(friend.getByRole('alert')).toContainText('Reconnecting');
  await friend.context().setOffline(false);
  await expect(friend.getByRole('alert')).toBeHidden();
  await expect(friend.getByText('Round 2 of 5')).toBeVisible();

  // Opening the link again leads back to the same Player, and the old page gives way.
  const reopened = await host.context().newPage();
  await reopened.goto(link);
  await expect(reopened.locator(GAME)).toBeVisible();
  await expect(host.getByRole('alert')).toContainText('another tab');
  await reopened.reload();
  await expect(reopened.locator(GAME)).toBeVisible();

  await server.stop();
  for (const page of [reopened, friend]) {
    await expect(page.getByRole('alert')).toContainText('The server is restarting');
  }
});

test('R and Esc work as soon as an Item can be picked, on a slow connection too', async ({ openPage }) => {
  const page = await openPage();
  let load = () => {};
  const loaded = new Promise<void>((resolve) => (load = resolve));
  await page.route(/createGame.*\.js/, async (route) => {
    await loaded;
    await route.continue();
  });
  const placed: unknown[] = [];
  page.on('websocket', (socket) =>
    socket.on('framesent', ({ payload }) => {
      const message = JSON.parse(String(payload)) as { type: string };
      if (message.type === 'place') placed.push(message);
    }),
  );
  await page.getByLabel('Your name').fill('Ana');
  await page.getByRole('button', { name: 'Create a Session' }).click();
  await page.getByRole('button', { name: 'Start the Match' }).click();

  const card = page.locator('.offer button').first();
  await expect(card).toBeVisible();
  await expect(card).toBeDisabled();
  await expect(page.locator('.instruction')).toContainText('Loading');
  load();
  // Without waiting for anything else.
  await card.click();
  await page.keyboard.press('Escape');
  await card.click();
  await page.keyboard.press('r');
  await clickCell(page, 20, 4);
  await expect.poll(() => placed).toEqual([expect.objectContaining({ item: 'plank', rotation: 1 })]);
});

test('the home page leads back to a saved place, for as long as it exists', async ({ server, openPage }) => {
  const page = await openPage();
  const back = page.getByRole('button', { name: /^Return to/ });
  await expect(page.getByRole('button', { name: 'Join' })).toBeVisible();
  await expect(back).toBeHidden();
  await page.getByLabel('Your name').fill('Ana B');
  await page.getByRole('button', { name: 'Create a Session' }).click();
  const code = new URL(await page.getByLabel('Link to this Session').inputValue()).searchParams.get('code')!;
  await page.getByRole('button', { name: 'Start the Match' }).click();
  await expect(page.getByText('Round 1 of')).toBeVisible();

  await page.goto(server.httpUrl);
  await expect(back).toHaveText(`Return to Session ${code} as Ana B`);
  await back.click();
  await expect(page.getByText('Round 1 of')).toBeVisible();

  // Typing the same name leads there too, however it is written.
  await page.goto(server.httpUrl);
  await page.getByLabel('Your name').fill('ana  b');
  await page.getByLabel('Session code').fill(code.toLowerCase());
  await page.getByRole('button', { name: 'Join' }).click();
  await expect(page.getByText('Round 1 of')).toBeVisible();

  // Now the place goes, which the page can't know before it asks.
  await page.goto(server.httpUrl);
  await page.evaluate(() => {
    const place = JSON.parse(localStorage.getItem('lanka.place')!);
    localStorage.setItem('lanka.place', JSON.stringify({ ...place, token: 'gone' }));
  });
  await back.click();
  await expect(page.getByRole('alert')).toContainText('Your place in that Session is gone');
  await expect(back).toBeHidden();
  await expect(page.getByRole('button', { name: 'Join' })).toBeEnabled();
});

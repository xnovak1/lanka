import type { Page } from '@playwright/test';
import { PLAYER_COLORS } from '../../src/server/playerColors.ts';
import { findColor } from './findColor.ts';
import { expect, test } from './fixtures.ts';

test('two Players meet in a Session and move in a Match', async ({ server, openPage }) => {
  const host = await openPage();
  await host.getByRole('button', { name: 'Create a Session' }).click();
  await expect(host.getByRole('alert')).toHaveText('Type your name first.');
  await host.getByLabel('Your name').fill('<b>Ana</b>');
  await host.getByRole('button', { name: 'Create a Session' }).click();
  // The name is shown as typed, not as HTML.
  await expect(host.getByRole('listitem')).toHaveText(['<b>Ana</b>HostYou']);

  const link = await host.getByLabel('Link to this Session').inputValue();
  const friend = await openPage(link);
  await friend.getByLabel('Your name').fill('<B>ana</B>');
  await friend.getByRole('button', { name: 'Join' }).click();
  await expect(friend.getByRole('alert')).toContainText('already has that name');
  await friend.getByLabel('Your name').fill('Ben');
  await friend.getByLabel('Your name').press('Enter');

  await expect(friend.getByRole('listitem')).toHaveText(['<b>Ana</b>Host', 'BenYou']);
  await expect(host.getByRole('listitem')).toHaveText(['<b>Ana</b>HostYou', 'Ben']);
  await expect(friend.getByRole('button', { name: 'Start the Match' })).toBeHidden();

  await host.getByRole('button', { name: 'Start the Match' }).click();
  for (const page of [host, friend]) await expect(page.locator('canvas')).toBeVisible();

  const where = async (page: Page, player: number) => (await findColor(page, PLAYER_COLORS[player]!))?.x ?? 0;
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
  await host.keyboard.up('ArrowRight');
  // On their own page the friend is drawn in front, so the Host can't cover them.
  expect(await where(friend, 1)).toBeCloseTo(friendStart, 2);

  await server.stop();
  for (const page of [host, friend]) {
    await expect(page.getByRole('alert')).toContainText('The server is restarting');
  }
});

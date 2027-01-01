import type { Page } from '@playwright/test';
import { GAME } from './findColor.ts';
import { expect, test } from './fixtures.ts';

const findPublic = (page: Page) => page.getByRole('button', { name: 'Find a public Session' }).click();
const access = (page: Page) => page.getByLabel('Who can join');

test('a Player opens a Session to everyone, and another one finds, joins and leaves it', async ({ openPage }) => {
  const [host, guest] = [await openPage(), await openPage()];
  await guest.getByLabel('Your name').fill('Ana');
  await findPublic(guest);
  await expect(guest.getByText('There is no public Session right now')).toBeVisible();

  await host.getByLabel('Your name').fill('Ana');
  await host.getByRole('button', { name: 'Create a Session' }).click();
  await expect(access(host)).toHaveValue('private');
  const link = host.getByLabel('Link to this Session');
  const code = new URL(await link.inputValue()).searchParams.get('code')!;
  await access(host).selectOption('public');
  await expect(link).toBeHidden();
  await expect(host.getByText(code)).toBeHidden();

  // The list follows without being asked again.
  const row = guest.getByRole('listitem');
  await expect(row).toContainText('1 of 10 Players · Meadow');
  await expect(row).toContainText('Waiting');
  await host.getByRole('button', { name: 'Canyon' }).click();
  await expect(row).toContainText('Canyon');

  await guest.getByRole('button', { name: 'Join Ana' }).click();
  await expect(guest.getByRole('alert')).toContainText('already has that name');
  await guest.getByLabel('Your name').fill('Ben');
  await guest.getByRole('button', { name: 'Join Ana' }).click();
  await expect(host.getByRole('listitem')).toHaveText(['AnaHostYou', 'BenRemove']);
  await expect(access(guest)).toBeDisabled();
  await expect(guest.getByRole('button', { name: 'Remove' })).toHaveCount(0);

  // Nothing is left that would lead back.
  await guest.getByRole('button', { name: 'Leave' }).click();
  await expect(guest.getByRole('button', { name: /^Return to/ })).toBeHidden();
  await expect(guest.getByLabel('Your name')).toHaveValue('Ben');
  await expect(guest.getByLabel('Session code')).toHaveValue('');
  await expect(host.getByRole('listitem')).toHaveCount(1);

  await access(host).selectOption('private');
  await expect(host.getByText(code, { exact: true })).toBeVisible();
});

test('the Host removes a Player during a Match, and a Player leaves one', async ({ openPage }) => {
  const open = () => openPage(undefined, { webGL: false });
  const [host, guest] = [await open(), await open()];
  await host.getByLabel('Your name').fill('Ana');
  await findPublic(host);
  await host.getByRole('button', { name: 'Create a public Session' }).click();
  await expect(access(host)).toHaveValue('public');

  await guest.getByLabel('Your name').fill('Ben');
  await findPublic(guest);
  await guest.getByRole('button', { name: 'Join Ana' }).click();
  await expect(host.getByRole('listitem')).toHaveCount(2);
  await host.getByRole('button', { name: 'Start the Match' }).click();
  for (const page of [host, guest]) await expect(page.locator(GAME)).toBeVisible();

  const menu = (page: Page) => page.getByRole('button', { name: 'Players' });
  // It is beside the Map, like the mute button.
  const [map, button] = [(await host.locator(GAME).boundingBox())!, (await menu(host).boundingBox())!];
  expect(map.x + map.width).toBeLessThanOrEqual(button.x);

  await menu(host).click();
  await host.getByRole('button', { name: 'Remove Ben' }).click();
  await host.getByRole('button', { name: 'Cancel' }).click();
  await host.getByRole('button', { name: 'Remove Ben' }).click();
  await host.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(guest.getByRole('alert')).toHaveText('The Host removed you from the Session.');
  await expect(guest.getByRole('button', { name: /^Return to/ })).toBeHidden();
  await expect(host.getByRole('listitem')).toHaveText(['AnaHostYou']);

  // Nobody is kept from joining again, not even during the Match.
  await findPublic(guest);
  await expect(guest.getByRole('listitem')).toContainText('Round 1 of 20');
  await guest.getByRole('button', { name: 'Join Ana' }).click();
  await expect(guest.locator(GAME)).toBeVisible();

  await host.getByRole('button', { name: 'Leave the Session' }).click();
  await host.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(host.getByRole('button', { name: 'Create a Session' })).toBeVisible();
  await menu(guest).click();
  await expect(guest.getByRole('listitem')).toHaveText(['BenHostYou']);
  await guest.keyboard.press('Escape');
  await expect(guest.getByRole('listitem')).toHaveCount(0);
});

test('the list says when the server is out of reach, and comes back with it', async ({ openPage }) => {
  const page = await openPage();
  await findPublic(page);
  const create = page.getByRole('button', { name: 'Create a public Session' });
  await expect(create).toBeVisible();
  // The fixture fails for errors on the page, and a browser without a network logs one, so only the event is used.
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await expect(page.getByRole('alert')).toContainText('Could not reach the server');
  await expect(create).toBeHidden();
  await expect(create).toBeVisible();
  await expect(page.getByRole('alert')).toBeHidden();
});

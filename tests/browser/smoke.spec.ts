import { expect, test } from './fixtures.ts';

test('two Players meet in a Session and start a Match', async ({ server, openPage }) => {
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

  await server.stop();
  for (const page of [host, friend]) {
    await expect(page.getByRole('alert')).toContainText('The server is restarting');
  }
});

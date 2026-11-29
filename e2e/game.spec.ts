import { expect, test, type Browser, type Page } from '@playwright/test';

async function openAs(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/');
  await page.fill('#name', name);
  return page;
}

test('a single player can play a round against bots', async ({ browser }) => {
  const page = await openAs(browser, 'Ada');
  await expect(page).toHaveTitle('Arena shooter');
  await expect(page.locator('#home h1')).toHaveText('Arena shooter');
  await page.click('#create');

  await expect(page.locator('#lobby')).toBeVisible();
  await expect(page.locator('#lobby-code')).toHaveText(/^[A-Z2-9]{4}$/);
  await expect(page.locator('#players li')).toHaveCount(1);

  await page.click('#start-bots');
  await expect(page.locator('#game')).toBeVisible();

  const code = (await page.locator('#lobby-code').textContent())!;
  const room = await page.request.get(`/api/rooms/${code}`);
  const bots = (
    (await room.json()) as { players: { name: string; isBot: boolean }[] }
  ).players.filter((p) => p.isBot);
  expect(bots).toHaveLength(3);
  for (const bot of bots) expect(bot.name).not.toMatch(/^Bot \d+$/); // funny names, not numbers

  // The canvas is drawn with the arena: wait until something has been rendered.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!;
        const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
        return data.some((value, index) => index % 4 === 3 && value > 0);
      }),
    )
    .toBe(true);
});

test('two players share a room, and the survivor wins when the other leaves', async ({
  browser,
}) => {
  const host = await openAs(browser, 'Ada');
  await host.click('#create');
  await expect(host.locator('#lobby-code')).toHaveText(/^[A-Z2-9]{4}$/);
  const code = (await host.locator('#lobby-code').textContent())!;

  const guest = await openAs(browser, 'Grace');
  await guest.fill('#code', code);
  await guest.click('#join');

  for (const page of [host, guest]) {
    await expect(page.locator('#players li')).toHaveCount(2);
  }
  await expect(guest.locator('#host-controls')).toBeHidden();

  await host.click('#start');
  await expect(host.locator('#game')).toBeVisible();
  await expect(guest.locator('#game')).toBeVisible();

  await guest.close();
  await expect(host.locator('#banner')).toHaveText('You win!');

  const rows = host.locator('#scoreboard-body tr');
  await expect(host.locator('#scoreboard')).toBeVisible();
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).locator('td').nth(1)).toHaveText('Ada'); // winner on top
  await expect(rows.nth(1).locator('td').nth(1)).toHaveText('Grace');

  // The room resets to the lobby, but the scoreboard stays until the player closes it.
  await expect(host.locator('#lobby')).toBeVisible({ timeout: 15_000 });
  await expect(host.locator('#scoreboard')).toBeVisible();
  await expect(rows).toHaveCount(2);

  await host.click('#scoreboard-close');
  await expect(host.locator('#scoreboard')).toBeHidden();
});

test('joining an unknown room shows an error', async ({ browser }) => {
  const page = await openAs(browser, 'Ada');
  await page.fill('#code', 'ZZZZ');
  await page.click('#join');
  await expect(page.locator('#home-error')).toHaveText('Room not found');
});

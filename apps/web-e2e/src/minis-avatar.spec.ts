import { expect, test } from '@playwright/test';

test('AWARD-014: shows award looks as thumbnails and interactive portraits, with a fallback', async ({
  page,
}, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00Z'));
  const winner = {
    id: 'maria',
    name: 'Maria Rossi',
    avatar_color: '#a8e6cf',
    type: 'female',
    current_elo: 1120,
    current_win_streak: 5,
    active: true,
    games: 12,
    wins: 9,
    goals_for: 50,
    goals_against: 30,
    win_rate: 75,
  };
  const players = [
    winner,
    {
      ...winner,
      id: 'mario',
      name: 'Mario Bianchi',
      type: 'male',
      current_elo: 1050,
      current_win_streak: 0,
    },
  ];
  await page.route('**/env.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.__BILIARDINO_ENV__ = ${JSON.stringify({
        supabaseUrl: 'https://test.supabase.co',
        supabasePublishableKey: 'test-publishable-key',
      })};`,
    }),
  );
  await page.route('https://test.supabase.co/**', (route) => {
    const relation = new URL(route.request().url()).pathname.split('/').at(-1);
    switch (relation) {
      case 'players':
      case 'player_statistics':
        return route.fulfill({ json: players });
      case 'monthly_elo_rankings':
        return route.fulfill({
          json: players.map((player, index) => ({
            month_start: '2026-12-01',
            player_id: player.id,
            elo_gained: 25 - index,
            rank: index + 1,
          })),
        });
      default:
        return route.fulfill({ json: [] });
    }
  });

  await page.goto('/classifiche');
  await page.getByRole('button', { name: 'Classifica generale' }).click();
  const row = page
    .locator('#global-ranking')
    .getByRole('link', { name: /Maria Rossi/ });
  const thumbnail = row.locator('t-mini');
  await expect(
    thumbnail.locator('mini-avatar img:not([hidden])'),
  ).toBeVisible();
  await expect(thumbnail).toHaveAttribute('skin', 'gold');
  await expect(thumbnail).toHaveAttribute('hair', 'winstreak-5');
  await expect(thumbnail).toHaveAttribute('expression', 'cool');
  await expect(thumbnail).toHaveAttribute('eyewear', 'sunglasses');
  await expect(thumbnail.locator('canvas')).toHaveCount(0);
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('minis-ranking.png') });

  await row.click();
  const hero = page.locator('app-player-avatar.hero');
  await expect(
    hero.locator('t-mini mini-avatar canvas:not([hidden])'),
  ).toBeVisible();
  await expect(
    hero.getByRole('img', { name: /^Avatar di Maria Rossi/ }),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('minis-profile.png') });

  await page.route('**/minis/face.glb', (route) => route.abort());
  const failedModel = page.waitForEvent(
    'requestfailed',
    (request) => new URL(request.url()).pathname === '/minis/face.glb',
  );
  await page.reload();
  await failedModel;
  await expect(hero.locator('t-mini mini-avatar')).toBeAttached();
  await expect(hero.locator('.avatar-layer-face')).toBeVisible();
  await expect(hero.locator('canvas:not([hidden])')).toHaveCount(0);
});

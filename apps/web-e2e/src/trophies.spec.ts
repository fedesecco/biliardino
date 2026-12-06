import { expect, test } from '@playwright/test';
import assert from 'node:assert/strict';

for (const width of [320, 393]) {
  test(`AWARD-009, AWARD-010, RANK-004/006: trophy shelves and sticky rankings at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 750 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.setFixedTime(new Date('2026-12-22T12:00:00Z'));
    const winner = {
      id: 'winner', name: 'Maria Rossi', avatar_color: '#a8e6cf',
      current_elo: 1120, current_win_streak: 0, type: 'female', active: true,
      games: 12, wins: 9, goals_for: 50, goals_against: 30, win_rate: 75,
    };
    const unqualified = { ...winner, id: 'new-player', name: 'Mario Bianchi', games: 9 };
    const standings = [winner, unqualified, ...Array.from({ length: 18 }, (_, index) => ({
      ...winner, id: `player-${index}`, name: `Giocatore ${index + 1}`,
      current_elo: 1100 - index,
    }))];
    await page.route('**/env.js', (route) => route.fulfill({
      contentType: 'text/javascript',
      body: `window.__BILIARDINO_ENV__ = ${JSON.stringify({
        supabaseUrl: 'https://test.supabase.co',
        supabasePublishableKey: 'test-publishable-key',
      })};`,
    }));
    await page.route('https://test.supabase.co/**', (route) => {
      const table = new URL(route.request().url()).pathname.split('/').at(-1);
      switch (table) {
        case 'players':
        case 'player_statistics':
          return route.fulfill({ json: standings });
        case 'monthly_elo_rankings':
          return route.fulfill({ json: standings.map((player, index) => ({
            month_start: '2026-12-01', player_id: player.id, elo_gained: 25 - index, rank: index + 1,
          })) });
        case 'monthly_champions':
          return route.fulfill({ json: ['2026-11-01', '2026-06-01', '2026-05-01'].map((month_start) => ({
            month_start, player_id: winner.id, elo_gained: 25,
          })) });
        case 'podium_trophies_2026':
          return route.fulfill({ json: [{ player_id: winner.id, position: 1 }] });
        default:
          return route.fulfill({ json: [] });
      }
    });

    await page.goto('/');
    await page.getByRole('navigation', { name: 'Navigazione principale' }).getByRole('link', { name: 'Trofei' }).click();
    const cabinet = page.getByRole('list', { name: 'Vetrina dei trofei' });
    const shelves = cabinet.getByRole('listitem');
    const nameplates = shelves.locator('.nameplate');
    await expect(nameplates.locator('strong')).toHaveText(['2026', 'novembre 2026', 'giugno 2026', 'maggio 2026']);
    await expect(nameplates.getByRole('link')).toHaveText(Array<string>(4).fill(winner.name));
    await expect(shelves.getByRole('img', { name: 'Miglior giocatore di giugno 2026' }))
      .toHaveAttribute('src', '/trophies/2026-06-256.webp');
    await expect(shelves.getByRole('img', { name: 'Miglior giocatore di maggio 2026' }))
      .toHaveAttribute('src', '/trophies/2026-05-256.webp');
    const cabinetBox = await cabinet.boundingBox();
    const firstBox = await shelves.nth(0).boundingBox();
    const secondBox = await shelves.nth(1).boundingBox();
    const thirdBox = await shelves.nth(2).boundingBox();
    assert(cabinetBox && firstBox && secondBox && thirdBox, 'Vetrina o ripiano non renderizzato');
    expect(firstBox.y).toBeLessThan(secondBox.y);
    expect(secondBox.y + secondBox.height).toBeLessThanOrEqual(cabinetBox.y + cabinetBox.height);
    expect(thirdBox.y).toBeGreaterThanOrEqual(cabinetBox.y + cabinetBox.height - 7);
    await page.screenshot({ path: testInfo.outputPath('vetrina.png') });

    const juneWinner = shelves.nth(2).getByRole('link', { name: winner.name });
    await juneWinner.scrollIntoViewIfNeeded();
    await expect(juneWinner).toBeInViewport();
    await juneWinner.click();
    await expect(page.getByRole('heading', { name: winner.name })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Modifica' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Apri Miglior giocatore di giugno 2026' }).click();
    await expect(page.getByRole('dialog').getByRole('img', { name: 'Miglior giocatore di giugno 2026' }))
      .toHaveAttribute('src', '/trophies/2026-06-1024.webp');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Apri Trofeo annuale 2026 · 1° posto' }).click();
    await expect(page.getByRole('dialog')).toContainText('Trofeo annuale 2026 · 1° posto');

    await page.goto(`/giocatore/${winner.id}/modifica`);
    await expect(page).toHaveURL(/\/accedi$/);

    await page.getByRole('link', { name: 'Classifiche' }).click();
    await expect(page.locator('.awards-grid app-trophy-artwork, .awards-grid img[src*="/trophies/"]')).toHaveCount(0);
    const ranking = page.getByRole('button', { name: 'Classifica generale' });
    const filter = page.locator('.global-ranking-filter');
    const annualShortcut = page.getByRole('button', { name: 'Apri trofei annuali 2026' });
    await expect(filter).toHaveAttribute('aria-label', 'Mostra i giocatori non classificabili');
    await expect(annualShortcut).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('classifiche.png'), fullPage: true });
    const previewDialog = page.getByRole('dialog');
    await annualShortcut.click();
    await expect(previewDialog.getByRole('heading', { name: 'Trofei annuali 2026' })).toBeVisible();
    await expect(previewDialog.getByRole('img')).toHaveCount(3);
    await expect(previewDialog).toContainText('Trofei annuali assegnati');
    await expect(previewDialog.getByRole('img', { name: '1° posto' }))
      .toHaveAttribute('src', '/trophies/podium-2026-1-1024.webp');
    await page.mouse.click(1, 1);
    await expect(previewDialog).toBeHidden();
    await expect(annualShortcut).toBeFocused();

    const monthlyTrophy = page.getByRole('button', { name: /Trofeo mensile · Dicembre 2026/ });
    await page.clock.setFixedTime(new Date('2027-01-01T03:04:59Z'));
    await monthlyTrophy.click();
    await expect(previewDialog.locator('img')).toHaveAttribute('src', '/trophies/2026-12-1024.webp');
    const monthlyImage = previewDialog.locator('img');
    const transform = await monthlyImage.evaluate((image) => getComputedStyle(image).transform);
    await monthlyImage.hover();
    await expect(monthlyImage).toHaveCSS('transform', transform);
    await expect(previewDialog.getByRole('timer')).toHaveText('0g 0h 0m 1s');
    await page.screenshot({ path: testInfo.outputPath('conto-alla-rovescia.png') });
    await page.clock.setFixedTime(new Date('2027-01-01T03:05:00Z'));
    await expect(previewDialog).toContainText('Assegnazione non ancora pubblicata');
    await page.keyboard.press('Escape');
    await expect(previewDialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Classifica mensile' })).toHaveAttribute('aria-expanded', 'false');
    await ranking.click();
    const global = page.locator('#global-ranking');
    const unqualifiedLink = global.getByRole('link', { name: /Mario Bianchi/ });
    await expect(unqualifiedLink).toHaveCount(0);
    await expect(filter).toHaveAttribute('aria-pressed', 'true');
    await filter.click();
    await expect(filter).toHaveAttribute('aria-pressed', 'false');
    await expect(filter).toHaveAttribute('aria-label', 'Nascondi i giocatori non classificabili');
    await expect(ranking).toHaveAttribute('aria-expanded', 'true');
    await expect(unqualifiedLink).toBeVisible();
    await filter.click();
    await expect(unqualifiedLink).toHaveCount(0);

    await global.getByRole('link').nth(12).scrollIntoViewIfNeeded();
    await expect.poll(async () => (await ranking.boundingBox())?.y).toBeLessThan(20);
    await expect(filter).toBeInViewport({ ratio: 1 });
    await expect(annualShortcut).toBeInViewport({ ratio: 1 });

    const monthly = page.getByRole('button', { name: 'Classifica mensile' });
    await monthly.click();
    const monthlyRegion = page.locator('#monthly-ranking');
    await monthlyRegion.getByRole('link').nth(12).scrollIntoViewIfNeeded();
    await expect.poll(async () => (await monthly.boundingBox())?.y).toBeLessThan(20);
    await expect(monthly).toBeInViewport({ ratio: 1 });
    await expect(filter).not.toBeInViewport();
    await page.screenshot({ path: testInfo.outputPath('classifica-sticky.png') });
  });
}

test('RANK-004: annual trophies share one countdown and do not open individual views', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 750 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/env.js', (route) => route.fulfill({
    contentType: 'text/javascript',
    body: 'window.__BILIARDINO_ENV__ = {};',
  }));
  await page.clock.setFixedTime(new Date('2026-12-31T22:59:58Z'));
  await page.goto('/classifiche');
  const global = page.locator('.global-card');
  const monthly = page.locator('.monthly-award');
  const dialog = page.getByRole('dialog');
  const catalogue = global.getByRole('button', { name: 'Apri trofei annuali 2026' });
  await catalogue.click();
  const title = dialog.getByRole('heading', { name: 'Trofei annuali 2026' });
  const trophies = dialog.getByRole('img');
  await expect(title).toBeVisible();
  await expect(trophies).toHaveCount(3);
  for (const position of [1, 2, 3]) {
    await expect(dialog.getByRole('img', { name: `${position}° posto` }))
      .toHaveAttribute('src', `/trophies/podium-2026-${position}-1024.webp`);
  }
  await expect(dialog.getByRole('timer')).toHaveText('0g 0h 0m 2s');
  await page.screenshot({ path: testInfo.outputPath('trofei-annuali.png') });
  await trophies.nth(1).click();
  await expect(title).toBeVisible();
  await expect(trophies).toHaveCount(3);
  await expect(dialog.getByRole('button')).toHaveCount(0);
  await page.clock.setFixedTime(new Date('2026-12-31T22:59:59Z'));
  await expect(dialog.getByRole('timer')).toHaveText('0g 0h 0m 1s');
  await page.clock.setFixedTime(new Date('2026-12-31T23:00:00Z'));
  await expect(dialog).toContainText('Assegnazione non ancora pubblicata');
  await page.mouse.click(1, 1);
  await expect(dialog).toBeHidden();

  await page.clock.setFixedTime(new Date('2028-02-10T12:00:00Z'));
  await page.reload();
  await expect(global.locator('.trophy-shortcut')).toHaveCount(0);
  await monthly.getByRole('button', { name: 'Apri Trofeo mensile · Febbraio 2028' }).click();
  await expect(dialog.getByRole('img', { name: /Illustrazione del trofeo mensile non disponibile/ })).toBeVisible();
  await expect(dialog.getByRole('timer')).toBeVisible();
  await page.keyboard.press('Escape');

  await expect(monthly.locator('app-trophy-artwork')).toHaveCount(0);
});

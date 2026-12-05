import { expect, test } from '@playwright/test';

const storageKey = 'lastOpenedVersion';

test('GEN-006: signals unread versions and acknowledges the changelog', async ({ context, page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 750 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await context.route('**/env.js', (route) => route.fulfill({
    contentType: 'text/javascript',
    body: 'window.__BILIARDINO_ENV__ = {};',
  }));
  await page.goto('/');
  const version = page.locator('.version-link');
  const indicator = version.locator('.version-unread-dot');
  await expect(indicator).toBeVisible();
  expect(await indicator.evaluate((dot) => getComputedStyle(dot, '::before').animationName)).not.toBe('none');
  expect(await indicator.evaluate((dot) => getComputedStyle(dot).animationName)).toBe('none');
  await expect(version).toHaveAccessibleName(/novità non lette/);
  await expect(version).toBeInViewport({ ratio: 1 });
  const current = (await version.innerText()).trim().slice(1);
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), storageKey)).toBeNull();
  await page.screenshot({ path: testInfo.outputPath('novita-changelog.png') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await indicator.evaluate((dot) => getComputedStyle(dot, '::before').animationName)).toBe('none');

  await version.click();
  await expect(page.getByRole('heading', { name: 'Changelog' })).toBeVisible();
  await expect(indicator).toHaveCount(0);
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), storageKey)).toBe(current);
  await page.goto('/');
  await expect(version).toBeVisible();
  await expect(indicator).toHaveCount(0);

  const [major, minor, patch] = current.split('.').map(Number);
  await page.evaluate((key) => localStorage.setItem(key, '1.9.0'), storageKey);
  await page.reload();
  await expect(indicator).toBeVisible();

  const otherTab = await context.newPage();
  await otherTab.goto('/changelog');
  await expect(otherTab.getByRole('heading', { name: 'Changelog' })).toBeVisible();
  await expect(indicator).toHaveCount(0);
  await otherTab.close();

  const newer = `${major}.${minor}.${patch + 1}`;
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [storageKey, newer]);
  await page.reload();
  await expect(version).toBeVisible();
  await expect(indicator).toHaveCount(0);

  await page.evaluate((key) => localStorage.setItem(key, 'versione non valida'), storageKey);
  await page.reload();
  await expect(indicator).toBeVisible();
});

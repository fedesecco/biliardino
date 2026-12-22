import { expect, test } from '@playwright/test';

for (const path of ['/avatars', '/avatar-lab']) {
  test(`AWARD-013: redirects ${path} to the public home page`, async ({ page }) => {
    await page.route('**/env.js', (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: 'window.__BILIARDINO_ENV__ = {};',
      }),
    );
    await page.goto(path);
    await expect(page).toHaveURL('/');
  });
}

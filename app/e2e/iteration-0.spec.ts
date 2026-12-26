import { expect, test } from '@playwright/test';
import { version } from '../package.json';

test('la version est affichée dans Réglages', async ({ page }) => {
  await page.goto('');
  await page.getByRole('link', { name: 'Réglages' }).click();
  await expect(page.getByText(`Version ${version}`)).toBeVisible();
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { name: 'Fléchettes' })).toBeVisible();
});

test("l'application se relance hors ligne, même sur un écran profond", async ({
  page,
  context,
}) => {
  await page.goto('');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.goto('reglages');
  await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();
  const fonts = await page.evaluate(async () => {
    await document.fonts.load('700 20px "Barlow Condensed"');
    return document.fonts.check('700 20px "Barlow Condensed"');
  });
  expect(fonts).toBe(true);
});

test('le manifeste et ses icônes sont servis', async ({ page, request }) => {
  await page.goto('');
  const href = await page
    .locator('link[rel=manifest]')
    .evaluate((link: HTMLLinkElement) => link.href);
  const manifest = await (await request.get(href)).json();
  expect(manifest.display).toBe('standalone');
  for (const icon of manifest.icons) {
    expect((await request.get(new URL(icon.src, href).href)).status()).toBe(200);
  }
});

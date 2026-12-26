import { expect, test } from '@playwright/test';

/** Tout nouvel écran s'ajoute ici. */
const screens = [
  { path: '', title: 'Fléchettes' },
  { path: 'reglages', title: 'Réglages' },
];

for (const { path, title } of screens) {
  test(`« ${title} » ne dépasse pas la largeur de l'écran`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    // Un élément qui déborde élargit toute la page mobile : on compare à la largeur de l'appareil.
    expect(await page.evaluate(() => window.innerWidth)).toBe(page.viewportSize()?.width);
  });
}

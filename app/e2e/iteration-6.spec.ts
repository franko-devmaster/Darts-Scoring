import { expect, Page, test } from '@playwright/test';
import { option, restore } from './helpers';

const stat = (page: Page, label: string) =>
  page.getByRole('row', { name: new RegExp(`^${label}`) }).getByRole('cell');
const legend = (page: Page) => page.locator('app-trend-chart .legend');

test('les statistiques suivent la période, trois mois par défaut', async ({ page }) => {
  await restore(
    page,
    ['Anna', 'Marc'],
    [
      { player: 1, daysAgo: 2, volleys: [20] },
      { player: 1, daysAgo: 20, volleys: [10] },
      { player: 2, daysAgo: 20, volleys: [18] },
      { player: 1, daysAgo: 200, volleys: [3] },
    ],
  );
  await page.goto('statistiques');
  await expect(option(page, 'Période', '3 mois')).toHaveAttribute('aria-pressed', 'true');
  await expect(stat(page, 'Parties jouées')).toHaveText(['2', '1']);
  await expect(stat(page, 'Moyenne par volée')).toHaveText(['15,0', '18,0']);
  await expect(stat(page, 'Meilleure volée')).toHaveText(['20', '18']);

  // Le dernier jour d'abord, puis le jour touché.
  await expect(legend(page)).toContainText(/Anna 20,0\s+Marc -/);
  const plot = await page.locator('app-trend-chart .hit').boundingBox();
  if (!plot) throw new Error('Graphique introuvable');
  await page.touchscreen.tap(plot.x + 5, plot.y + 20);
  await expect(legend(page)).toContainText(/Anna 10,0\s+Marc 18,0/);

  await option(page, 'Période', '7 jours').click();
  await expect(stat(page, 'Parties jouées')).toHaveText(['1', '0']);
  await expect(legend(page)).not.toContainText('Marc');
  await option(page, 'Période', 'Tout').click();
  await expect(stat(page, 'Parties jouées')).toHaveText(['3', '1']);
});

test('chaque joueur garde sa couleur, du graphique au tableau', async ({ page }) => {
  await restore(
    page,
    ['Marc', 'Anna'],
    [
      { player: 1, daysAgo: 2, volleys: [20] },
      { player: 2, daysAgo: 20, volleys: [10] },
    ],
  );
  await page.goto('statistiques');
  const color = (root: string, name: string) =>
    page
      .locator(root)
      .filter({ hasText: name })
      .locator('.player-dot')
      .evaluate((dot) => getComputedStyle(dot).backgroundColor);
  const marc = await color('th', 'Marc');
  expect(marc).not.toBe(await color('th', 'Anna'));
  expect(await color('.legend .item', 'Marc')).toBe(marc);
  await option(page, 'Période', '7 jours').click();
  await expect(legend(page)).not.toContainText('Anna');
  expect(await color('.legend .item', 'Marc')).toBe(marc);
});

test('une période sans partie le dit', async ({ page }) => {
  await restore(page, ['Anna'], [{ player: 1, daysAgo: 200, volleys: [20] }]);
  await page.goto('statistiques');
  await expect(page.getByText('Aucune partie terminée sur cette période.')).toBeVisible();
  await expect(page.locator('app-trend-chart')).toHaveCount(0);
  await option(page, 'Période', '1 an').click();
  await expect(page.locator('app-trend-chart')).toBeVisible();
});

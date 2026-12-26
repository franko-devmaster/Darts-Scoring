import { expect, Page, test } from '@playwright/test';
import { startGame, throwDarts } from './helpers';

const open = (path: string) => async (page: Page) => void (await page.goto(path));
const four = ['Anna', 'Marc', 'Maximilienne-Zoé', 'Léo'];

/** Tout nouvel écran s'ajoute ici. */
const screens: { name: string; prepare: (page: Page) => Promise<void>; shows: string }[] = [
  { name: 'Accueil', prepare: open(''), shows: 'Fléchettes' },
  { name: 'Préparation', prepare: open('partie-rapide/501'), shows: 'Partie rapide 501' },
  { name: 'Réglages', prepare: open('reglages'), shows: 'Réglages' },
  { name: 'Jeu', prepare: (page) => startGame(page, { players: four }), shows: 'Maximilienne-Zoé' },
  {
    name: 'Fin',
    prepare: async (page) => {
      await startGame(page, { start: 301, players: ['Maximilienne-Zoé'] });
      await throwDarts(page, 'T20 T20 T20 T20 T11 D14');
    },
    shows: 'Entraînement terminé',
  },
];

for (const { name, prepare, shows } of screens) {
  test(`« ${name} » ne dépasse pas la largeur de l'écran`, async ({ page }) => {
    await prepare(page);
    await expect(page.getByText(shows).first()).toBeVisible();
    // Un élément qui déborde élargit toute la page mobile : on compare à la largeur de l'appareil.
    expect(await page.evaluate(() => window.innerWidth)).toBe(page.viewportSize()?.width);
  });
}

for (const players of [['Anna'], ['Anna', 'Marc'], four]) {
  test(`à ${players.length} joueur(s), la cible est maximale et rien n'est coupé`, async ({
    page,
  }, info) => {
    await startGame(page, { players });
    const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
    const board = await page.locator('app-board').boundingBox();
    // Toute la hauteur en paysage, toute la largeur en portrait.
    expect(board?.height).toBeCloseTo(info.project.name === 'paysage' ? height : width, 0);

    for (const element of await page.locator('app-score-card, .slot, .recap, .side button').all()) {
      const box = await element.boundingBox();
      if (!box || !board) throw new Error('Élément sans boîte');
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      const clearOfBoard = box.x + box.width <= board.x + 1 || box.y + box.height <= board.y + 1;
      expect(clearOfBoard).toBe(true);
    }
    // Chaque score et chaque prénom tient dans sa carte, sans être coupé.
    for (const scoreCard of await page.locator('app-score-card').all()) {
      const outer = await scoreCard.boundingBox();
      for (const part of await scoreCard.locator('.remaining, .name').all()) {
        const inner = await part.boundingBox();
        if (!outer || !inner) throw new Error('Élément sans boîte');
        expect(inner.y).toBeGreaterThanOrEqual(outer.y);
        expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height);
      }
      const score = scoreCard.locator('.remaining');
      expect(await score.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
  });
}

import { expect, Page, test } from '@playwright/test';
import { addGuests, begin, option, register, startGame, throwDarts } from './helpers';

const open = (path: string) => async (page: Page) => void (await page.goto(path));
const many = ['Anna', 'Marc', 'Maximilienne-Zoé', 'Bartholomé-Jean', 'Wilhelmina-Rose', 'Léo'];
const four = ['Anna', 'Marc', 'Maximilienne-Zoé', 'Léo'];

/** Tout nouvel écran s'ajoute ici. */
const screens: { name: string; prepare: (page: Page) => Promise<void>; shows: string }[] = [
  { name: 'Accueil', prepare: open(''), shows: 'Commencer une partie' },
  { name: 'Préparation', prepare: open('partie-rapide/501'), shows: 'Partie rapide 501' },
  { name: 'Partie en sets', prepare: open('partie-en-sets'), shows: 'Partie en sets' },
  { name: 'Championnat', prepare: open('championnat'), shows: 'Championnat du monde' },
  {
    name: 'Réglages',
    prepare: (page) => register(page, many),
    shows: 'Supprimer',
  },
  {
    name: 'Statistiques',
    prepare: async (page) => {
      await register(page, many);
      await page.goto('statistiques');
    },
    shows: 'Maximilienne-Zoé',
  },
  {
    name: 'Préparation avec joueurs enregistrés',
    prepare: async (page) => {
      await register(page, many);
      await page.goto('partie-en-sets');
    },
    shows: 'Maximilienne-Zoé',
  },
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

async function startSets(page: Page, players: string[]): Promise<void> {
  await page.goto('partie-en-sets');
  await addGuests(page, players);
  // 101 : la sortie conseillée est affichée dès la première volée.
  await option(page, 'Score de départ', '101').click();
  await begin(page);
}

for (const { players, format } of [
  { players: ['Anna'], format: 'rapide' },
  { players: ['Anna', 'Marc'], format: 'rapide' },
  { players: four, format: 'rapide' },
  { players: four, format: 'sets' },
]) {
  test(`à ${players.length} joueur(s), partie ${format}, la cible est maximale et rien n'est coupé`, async ({
    page,
  }, info) => {
    if (format === 'sets') await startSets(page, players);
    else await startGame(page, { players });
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

for (const path of ['partie-rapide/501', 'partie-en-sets', 'championnat']) {
  test(`« ${path} » garde « Commencer la partie » à l'écran`, async ({ page }) => {
    await page.goto(path);
    await addGuests(page, path === 'championnat' ? ['Anna', 'Marc'] : four);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.getByRole('button', { name: 'Commencer la partie' })).toBeInViewport({
      ratio: 1,
    });
  });
}

test('le résumé d’une manche gagnée tient avec un prénom de 16 caractères', async ({ page }) => {
  await startSets(page, ['Maximilienne-Zoé', 'Léo']);
  await throwDarts(page, 'T17 50');
  const recap = page.getByRole('status');
  await expect(recap).toContainText('gagne la manche');
  expect(await recap.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
});

for (const { players, format } of [
  { players: ['Anna', 'Marc'], format: 'rapide' },
  { players: four, format: 'sets' },
]) {
  test(`à ${players.length} joueurs, partie ${format}, toutes les cartes ont la même taille et tiennent`, async ({
    page,
  }) => {
    if (format === 'sets') await startSets(page, players);
    else await startGame(page, { players });
    const cards = await page.locator('app-score-card').all();
    const sizes = await Promise.all(cards.map((card) => card.boundingBox()));
    for (const size of sizes) {
      expect(size?.width).toBeCloseTo(sizes[0]?.width ?? 0, 0);
      expect(size?.height).toBeCloseTo(sizes[0]?.height ?? 0, 0);
    }
    // Aucun texte de la carte n'en recouvre un autre ni ne sort du cadre.
    const problems = await page.locator('app-score-card').evaluateAll((all) =>
      all.flatMap((card) => {
        const frame = card.getBoundingClientRect();
        const boxes = [...card.querySelectorAll('p')].map((p) => {
          const range = document.createRange();
          range.selectNodeContents(p);
          const text = range.getBoundingClientRect();
          return {
            css: p.className,
            right: Math.min(text.right, p.getBoundingClientRect().right),
            left: text.left,
            width: text.width,
          };
        });
        return boxes
          .filter((box) => box.width && (box.right > frame.right || box.left < frame.left))
          .map((box) => box.css);
      }),
    );
    expect(problems).toEqual([]);
  });
}

test('les listes de joueurs restent sur une seule colonne', async ({ page }) => {
  await register(page, many);
  const columns = async (selector: string, count: number) => {
    // Une ligne en train de disparaître se mesure à 0 : on attend que la liste soit à jour.
    await expect(page.locator(selector)).toHaveCount(count);
    const boxes = await page
      .locator(selector)
      .evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().left)));
    return new Set(boxes).size;
  };
  expect(await columns('app-players-form input[aria-label^="Prénom de"]', many.length)).toBe(1);
  await page.goto('partie-rapide/501');
  await page.getByRole('button', { name: 'Ajouter Anna' }).click();
  await page.getByRole('button', { name: 'Ajouter Marc' }).click();
  expect(await columns('.pick', many.length - 2)).toBe(1);
  expect(await columns('.player', 2)).toBe(1);
});

import { expect, Page, test } from '@playwright/test';
import { addGuests, begin, option, register, restore, startGame, throwDarts } from './helpers';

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
    name: 'Statistiques avancées avec graphique',
    prepare: async (page) => {
      const games = many.flatMap((_, i) =>
        [40, 9, 2].map((daysAgo) => ({ player: i + 1, daysAgo, volleys: [20, 10 + i] })),
      );
      await restore(page, many, games);
      await page.goto('statistiques');
      await page.getByRole('button', { name: 'Statistiques avancées' }).click();
    },
    shows: 'Évolution de la moyenne',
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

    for (const element of await page.locator('app-score-card, .slot, .side button').all()) {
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

/** Textes d'une carte coupés par son cadre, ou qui en recouvrent un autre. */
const cardProblems = (page: Page) =>
  page.locator('app-score-card').evaluateAll((cards) =>
    cards.flatMap((card) => {
      const frame = card.getBoundingClientRect();
      const parts = [
        ...card.querySelectorAll(
          'app-avatar, .name, .info, .tally, .remaining, .slot, .total, .stats',
        ),
      ]
        .map((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          const text = range.getBoundingClientRect();
          const own = element.getBoundingClientRect();
          // Le prénom se termine par des points de suspension : sa boîte fait foi.
          const css = element.className || element.tagName;
          const box = /name|slot|AVATAR/.test(css) ? own : text;
          return { css, left: box.left, right: box.right, top: box.top, bottom: box.bottom };
        })
        .filter((box) => box.right > box.left);
      const outside = parts
        .filter(
          (box) =>
            box.left < frame.left ||
            box.right > frame.right ||
            box.top < frame.top - 1 ||
            box.bottom > frame.bottom + 1,
        )
        .map((box) => `${box.css} hors cadre`);
      const over = parts.flatMap((a, i) =>
        parts
          .slice(i + 1)
          .filter(
            (b) =>
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
              // Les interlignes des grands chiffres se touchent sans que rien ne se voie.
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 12,
          )
          .map((b) => `${a.css} sur ${b.css}`),
      );
      return [...outside, ...over];
    }),
  );

for (const players of [['Anna'], ['Anna', 'Marc'], ['Maximilienne-Zoé', 'Marc', 'Léo'], four]) {
  for (const format of ['rapide', 'sets']) {
    test(`à ${players.length} joueur(s), partie ${format}, aucun texte des cartes n'est coupé ni recouvert`, async ({
      page,
    }) => {
      if (format === 'sets') await startSets(page, players);
      else await startGame(page, { players });
      expect(await cardProblems(page)).toEqual([]);
      // Volées à trois chiffres, annulées, puis en cours.
      await throwDarts(page, format === 'sets' ? 'T20 T20 0 0 0 T20 1 T17' : 'T20 T20 T20 T20 T20');
      expect(await cardProblems(page)).toEqual([]);
    });
  }
}

test('le tableau de chiffres tient à l’écran sans recouvrir le reste', async ({ page }) => {
  await startGame(page, { players: four });
  await page.getByRole('button', { name: 'Chiffres' }).click();
  await page.getByRole('button', { name: 'Triple', exact: true }).click();
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  const side = await page.locator('.side').boundingBox();
  const keys = await page.locator('app-keypad button').all();
  expect(keys).toHaveLength(25);
  for (const key of keys) {
    const box = await key.boundingBox();
    if (!box || !side) throw new Error('Élément sans boîte');
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    expect(box.x >= side.x + side.width - 1 || box.y >= side.y + side.height - 1).toBe(true);
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
  }
  // Les zones se distinguent : l'espace entre elles dépasse celui entre deux touches.
  const box = async (selector: string) => {
    const found = await page.locator(selector).boundingBox();
    if (!found) throw new Error('Élément sans boîte');
    return found;
  };
  const [scores, actions, pad] = [
    await box('.scores'),
    await box('.keys'),
    await box('.line >> nth=0'),
  ];
  expect(actions.height).toBeGreaterThanOrEqual(76);
  expect(actions.y - (scores.y + scores.height)).toBeGreaterThanOrEqual(20);
  const apart = Math.max(pad.x - (actions.x + actions.width), pad.y - (actions.y + actions.height));
  expect(apart).toBeGreaterThanOrEqual(20);
  // Il remplit toute la hauteur, comme la cible.
  const last = await keys[24].boundingBox();
  expect((last?.y ?? 0) + (last?.height ?? 0)).toBeGreaterThan(height - 20);
  await page.getByRole('button', { name: 'Triple 20' }).click();
  await expect(page.locator('.slot').first()).toHaveText('T20');
});

/** Barre d'état et indicateur d'accueil de l'iPad mini, absents de Chromium. */
async function showSystemBars(page: Page): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 24, bottom: 20 } });
}

for (const mode of ['Cible', 'Chiffres']) {
  for (const players of [['Anna', 'Marc'], four]) {
    test(`avec les barres de l’iPad, ${mode} à ${players.length} joueurs : le haut est dégagé et tout tient`, async ({
      page,
    }) => {
      await showSystemBars(page);
      await startSets(page, players);
      await throwDarts(page, 'T20 T20 20 T20 1');
      await page.getByRole('button', { name: mode }).click();
      const height = page.viewportSize()?.height ?? 0;
      const buttons = page.locator('.side button, app-keypad button');
      await expect(buttons).toHaveCount(mode === 'Cible' ? 5 : 30);
      for (const button of await buttons.all()) {
        const box = await button.boundingBox();
        // iPadOS floute une dizaine de pixels sous la barre d'état.
        expect(box?.y).toBeGreaterThanOrEqual(24 + 16);
        expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(height - 12);
      }
      expect(await cardProblems(page)).toEqual([]);
      const header = await page.locator('header').evaluate((element) => {
        const [text, modes] = [element.querySelector('p')!, element.querySelector('.modes')!];
        const range = document.createRange();
        range.selectNodeContents(text);
        return modes.getBoundingClientRect().left - range.getBoundingClientRect().right;
      });
      expect(header).toBeGreaterThanOrEqual(4);
    });
  }
}

test('l’annonce d’une manche gagnée tient avec un prénom de 16 caractères', async ({ page }) => {
  await startSets(page, ['Maximilienne-Zoé', 'Léo']);
  await throwDarts(page, 'T17 50');
  await expect(page.locator('.news')).toHaveText('Manche gagnée avec 101');
  expect(await cardProblems(page)).toEqual([]);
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

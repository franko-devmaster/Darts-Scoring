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
  test(`à ${players.length} joueur(s), partie ${format}, rien n'est coupé`, async ({ page }) => {
    if (format === 'sets') await startSets(page, players);
    else await startGame(page, { players });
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

interface Insets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Cadre d'un élément présent à l'écran. */
async function frame(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error('Élément sans boîte');
  return box;
}

/** Tous les boutons de l'écran de jeu, hors dialogue, et le bloc des scores. */
const controls = (page: Page) =>
  page.locator('.side button, app-keypad button').evaluateAll((buttons) =>
    buttons.map((button) => {
      const { top, bottom, left, right } = button.getBoundingClientRect();
      return { name: button.textContent?.trim() ?? '', top, bottom, left, right };
    }),
  );

/** Boutons séparés de moins de `gap` pixels. */
const overlaps = (boxes: ({ name: string } & Insets)[], gap: number) =>
  boxes.flatMap((a, i) =>
    boxes
      .slice(i + 1)
      .filter(
        (b) =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > -gap &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > -gap,
      )
      .map((b) => `${a.name} contre ${b.name}`),
  );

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

test.describe('sur iPad', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 500);

  test('les zones de saisie sont grandes et séparées', async ({ page }) => {
    await startGame(page, { players: four });
    await page.getByRole('button', { name: 'Triple', exact: true }).click();
    for (const key of await page.locator('app-keypad button').all()) {
      const box = await key.boundingBox();
      expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(48);
    }
    // L'espace entre deux zones dépasse celui entre deux touches.
    const [scores, actions, pad] = [
      await frame(page, '.scores'),
      await frame(page, '.keys'),
      await frame(page, '.line >> nth=0'),
    ];
    expect(actions.height).toBeGreaterThanOrEqual(76);
    expect(actions.y - (scores.y + scores.height)).toBeGreaterThanOrEqual(20);
    const apart = Math.max(
      pad.x - (actions.x + actions.width),
      pad.y - (actions.y + actions.height),
    );
    expect(apart).toBeGreaterThanOrEqual(20);
  });
});

/** Barres et découpes du système, absentes de Chromium. */
async function showSystemBars(page: Page, insets: Insets): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets });
}

const phones = [
  { name: 'iPhone', width: 393, height: 852, top: 59, bottom: 34, side: 0, key: 44 },
  { name: 'petit iPhone', width: 375, height: 667, top: 20, bottom: 0, side: 0, key: 38 },
  { name: 'iPhone couché', width: 852, height: 393, top: 0, bottom: 21, side: 59, key: 38 },
];

for (const players of [['Anna'], ['Anna', 'Marc'], four]) {
  for (const screen of phones) {
    test(`sur ${screen.name}, à ${players.length} joueur(s), tout tient et rien ne se touche`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== 'iphone');
      const { width, height, top, bottom, side } = screen;
      await page.setViewportSize({ width, height });
      await showSystemBars(page, { top, bottom, left: side, right: side });
      await startSets(page, players);
      await throwDarts(page, 'T20 T20 20 T20 1');
      await page.getByRole('button', { name: 'Triple', exact: true }).tap();
      const boxes = await controls(page);
      expect(boxes).toHaveLength(28);
      for (const box of boxes) {
        expect(box.top).toBeGreaterThanOrEqual(top);
        expect(box.bottom).toBeLessThanOrEqual(height - Math.max(8, bottom - 6));
        expect(box.left).toBeGreaterThanOrEqual(side);
        expect(box.right).toBeLessThanOrEqual(width - side);
        expect(box.bottom - box.top).toBeGreaterThanOrEqual(screen.key);
      }
      expect(overlaps(boxes, 5)).toEqual([]);
      // Le haut commence juste sous l'îlot, sans place perdue.
      expect(Math.min(...boxes.map((box) => box.top)) - top).toBeLessThanOrEqual(10);
      expect(await cardProblems(page)).toEqual([]);
      expect(await page.evaluate(() => window.innerWidth)).toBe(width);
    });
  }
}

for (const players of [['Anna', 'Marc'], four]) {
  test(`avec les barres de l’iPad, à ${players.length} joueurs, le haut est dégagé et tout tient`, async ({
    page,
  }, info) => {
    test.skip(info.project.name === 'iphone');
    await showSystemBars(page, { top: 24, bottom: 20, left: 0, right: 0 });
    await startSets(page, players);
    await throwDarts(page, 'T20 T20 20 T20 1');
    const height = page.viewportSize()?.height ?? 0;
    const boxes = await controls(page);
    expect(boxes).toHaveLength(28);
    for (const box of boxes) {
      // iPadOS floute une dizaine de pixels sous la barre d'état.
      expect(box.top).toBeGreaterThanOrEqual(24 + 16);
      expect(box.bottom).toBeLessThanOrEqual(height - 12);
    }
    expect(overlaps(boxes, 5)).toEqual([]);
    expect(await cardProblems(page)).toEqual([]);
  });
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
  }, info) => {
    test.skip(info.project.name === 'iphone', 'Les joueurs qui attendent sont en tuiles.');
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

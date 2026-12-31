import { expect, Page } from '@playwright/test';
import { BOARD_ORDER, BOARD_RADII, polar, SECTOR_ANGLE } from '../src/app/game/board-geometry';

export interface GameOptions {
  start?: 501 | 301;
  out?: 'Simple' | 'Double';
  players?: string[];
}

export async function addGuests(page: Page, players: string[]): Promise<void> {
  for (const player of players) {
    await page.getByLabel('Prénom d’un invité').fill(player);
    await page.getByRole('button', { name: 'Ajouter l’invité' }).click();
  }
}

export async function register(page: Page, players: string[]): Promise<void> {
  await page.goto('reglages');
  for (const player of players) {
    await page.getByLabel('Nouveau prénom').fill(player);
    await page.getByRole('button', { name: 'Ajouter un joueur' }).click();
    await expect(page.getByLabel(`Prénom de ${player}`)).toBeVisible();
  }
}

/** Un bouton d'un groupe de choix, par exemple « Double » dans « Sortie ». */
export const option = (page: Page, group: string, name: string) =>
  page.getByRole('group', { name: group }).getByRole('button', { name, exact: true });

export async function begin(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Commencer la partie' }).click();
  await expect(page.locator('app-score-card').first()).toBeVisible();
}

export async function startGame(
  page: Page,
  { start = 501, out = 'Double', players = ['Anna', 'Marc'] }: GameOptions = {},
): Promise<void> {
  await page.goto('');
  await page.getByRole('link', { name: `${start} Partie rapide` }).click();
  await expect(page.getByRole('heading', { name: `Partie rapide ${start}` })).toBeVisible();
  await addGuests(page, players);
  await option(page, 'Sortie', out).click();
  await begin(page);
}

/** Position à l'écran d'une zone : « T20 », « D16 », « 5 », « 25 », « 50 » ou « 0 » (bord noir). */
export async function zonePosition(page: Page, label: string): Promise<{ x: number; y: number }> {
  const box = await page.getByRole('img', { name: 'Cible de fléchettes' }).boundingBox();
  if (!box) throw new Error('Cible introuvable');
  const value = Number(label.replace(/[TD]/, ''));
  const radius = label.startsWith('T')
    ? 166
    : label.startsWith('D')
      ? 274
      : ({ 50: 0, 25: 54, 0: 316 }[value] ?? 220);
  const point = polar(
    radius,
    Math.max(
      0,
      BOARD_ORDER.findIndex((n) => n === value),
    ) * SECTOR_ANGLE,
  );
  const scale = box.width / (2 * BOARD_RADII.edge);
  return {
    x: box.x + box.width / 2 + point.x * scale,
    y: box.y + box.height / 2 + point.y * scale,
  };
}

/** Touche la cible pour chaque fléchette : `throwDarts(page, 'T20 5 D16')`. */
export async function throwDarts(page: Page, darts: string): Promise<void> {
  for (const dart of darts.split(' ')) {
    const { x, y } = await zonePosition(page, dart);
    await page.touchscreen.tap(x, y);
  }
}

/** Le tableau de chiffres : `pressKeys(page, 'T20 5 50')`. « 0 » passe par « Loupé ». */
export async function pressKeys(page: Page, darts: string): Promise<void> {
  const pad = page.locator('app-keypad');
  for (const dart of darts.split(' ')) {
    const name = { T: 'Triple', D: 'Double' }[dart[0]];
    if (name) await pad.getByRole('button', { name, exact: true }).tap();
    const value = dart.replace(/[TD]/, '');
    const key = Number(value) > 20 ? value : `${name ?? 'Simple'} ${value}`;
    if (value === '0') await page.getByRole('button', { name: 'Loupé' }).tap();
    else await pad.getByRole('button', { name: key, exact: true }).tap();
  }
}

export interface PlayedGame {
  player: number;
  daysAgo: number;
  /** Points de chaque volée, en une fléchette et deux loupées. */
  volleys: number[];
}

/** Remplit l'application par un import, sans jouer les parties. */
export async function restore(page: Page, names: string[], games: PlayedGame[]): Promise<void> {
  const backup = {
    app: 'flechettes',
    format: 1,
    exportedAt: new Date().toISOString(),
    players: names.map((name, i) => ({ id: i + 1, name, createdAt: new Date().toISOString() })),
    results: games.map(({ player, daysAgo, volleys }) => ({
      playerId: player,
      date: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
      start: 501,
      out: 'single',
      solo: false,
      won: false,
      sets: 0,
      legs: [volleys.flatMap((v) => [v, 0, 0].map((value) => ({ m: 1, v: value })))],
    })),
    settings: {},
  };
  await page.goto('reglages');
  await page.locator('input[type=file][accept*=json]').setInputFiles({
    name: 'sauvegarde.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await page.getByRole('button', { name: 'Remplacer', exact: true }).click();
  await expect(page.getByText('Données restaurées.')).toBeVisible();
}

export const activeCard = (page: Page) => page.locator('app-score-card[aria-current=true]');
export const card = (page: Page, player: string) =>
  page.locator('app-score-card').filter({ hasText: player });

/**
 * Attend que les écritures en cours soient terminées, avant de recharger la page ou d'en changer.
 * IndexedDB traite les transactions dans l'ordre : quand la nôtre passe, les précédentes sont finies.
 */
export async function saved(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open('flechettes');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const db = opening.result;
          const transaction = db.transaction([...db.objectStoreNames], 'readwrite');
          transaction.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
  );
}

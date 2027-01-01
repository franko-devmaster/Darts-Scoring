import { BrowserContext, expect, Page, test } from '@playwright/test';
import { addGuests, begin, option, register, throwDarts } from './helpers';

/** Dépôt GitHub simulé, commun à plusieurs appareils. */
class FakeRepo {
  content: string | null = null;
  version = 0;
  isPrivate = true;
  online = true;

  async connect(context: BrowserContext): Promise<void> {
    await context.route('https://api.github.com/**', async (route) => {
      if (!this.online) return route.abort('internetdisconnected');
      const request = route.request();
      const headers = { 'access-control-allow-origin': '*' };
      if (request.method() === 'OPTIONS')
        return route.fulfill({
          headers: {
            ...headers,
            'access-control-allow-headers': 'Authorization, Content-Type',
            'access-control-allow-methods': 'GET, PUT',
          },
        });
      if (request.headers()['authorization'] !== 'Bearer cle123')
        return route.fulfill({ status: 401, headers, json: {} });
      if (!request.url().includes('/contents/'))
        return route.fulfill({ headers, json: { private: this.isPrivate } });
      if (request.method() === 'PUT') {
        const { content, sha } = request.postDataJSON() as { content: string; sha?: string };
        if (sha !== (this.content ? `v${this.version}` : undefined))
          return route.fulfill({ status: 409, headers, json: {} });
        this.content = content;
        this.version++;
        return route.fulfill({ status: 201, headers, json: {} });
      }
      if (!this.content) return route.fulfill({ status: 404, headers, json: {} });
      const json = { content: this.content, encoding: 'base64', sha: `v${this.version}` };
      return route.fulfill({ headers, json });
    });
  }
}

const state = (page: Page) => page.getByTestId('synchronisation');

async function activate(page: Page, key = 'cle123'): Promise<void> {
  await page.goto('reglages');
  await page.getByLabel('Clé d’accès').fill(key);
  await page.getByRole('button', { name: 'Activer' }).click();
}

async function win(page: Page): Promise<void> {
  await page.goto('partie-rapide/301');
  await page.getByRole('button', { name: 'Ajouter Anna' }).click();
  await addGuests(page, ['Invitée']);
  await option(page, 'Sortie', 'Double').click();
  await begin(page);
  await throwDarts(page, 'T20 T20 T20 0 0 0 T20 T11 D14');
  await page.getByRole('button', { name: 'Retour à l’accueil' }).click();
}

const gamesWon = (page: Page) =>
  page.getByRole('row', { name: /^Parties gagnées/ }).getByRole('cell');

test('une partie jouée sur un appareil apparaît sur l’autre', async ({
  page,
  browser,
  baseURL,
}) => {
  const repo = new FakeRepo();
  await repo.connect(page.context());
  const context = await browser.newContext({ baseURL });
  await repo.connect(context);
  const other = await context.newPage();

  await register(page, ['Anna']);
  await activate(page);
  await expect(state(page)).toHaveText(/^Synchronisé à \d\d:\d\d\.$/);
  await activate(other);
  await expect(other.getByLabel('Prénom de Anna')).toBeVisible();

  // Après chaque partie, sans rien toucher.
  await win(page);
  await expect(page.getByText(/^Synchronisé à/)).toBeVisible();
  await expect.poll(() => repo.version).toBe(2);
  // Au lancement de l'autre appareil, même ouvert sur les statistiques.
  await other.goto('statistiques');
  await expect(gamesWon(other)).toHaveText(['1']);

  // Hors ligne, rien ne bloque ; la partie part au retour au réseau.
  repo.online = false;
  await win(other);
  await expect(other.getByText(/^Hors ligne\. Dernière synchronisation à/)).toBeVisible();
  repo.online = true;
  await other.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => repo.version).toBe(3);
  await page.goto('statistiques');
  await expect(gamesWon(page)).toHaveText(['2']);
  await context.close();
});

test('un dépôt public ou une mauvaise clé sont refusés', async ({ page }) => {
  const repo = new FakeRepo();
  await repo.connect(page.context());
  await register(page, ['Anna']);
  await activate(page, 'fausse');
  await expect(page.getByRole('alert')).toContainText('Accès refusé.');
  repo.isPrivate = false;
  await activate(page);
  await expect(page.getByRole('alert')).toContainText('Ce dépôt est public');
  expect(repo.content).toBeNull();
});

test('synchronisé, l’écran tient, la clé se change et la synchronisation se désactive', async ({
  page,
}) => {
  const repo = new FakeRepo();
  await repo.connect(page.context());
  await activate(page);
  await expect(state(page)).toHaveText(/^Synchronisé à/);
  const width = page.viewportSize()?.width;
  expect(await page.evaluate(() => window.innerWidth)).toBe(width);
  await page.getByRole('button', { name: 'Changer la clé d’accès' }).click();
  await page.getByLabel('Clé d’accès').fill('fausse');
  await page.getByRole('button', { name: 'Activer' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(state(page)).toHaveText(/^Synchronisé à/);

  await page.getByRole('button', { name: 'Désactiver' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Activer' })).toBeVisible();
  await page.goto('');
  await expect(page.getByText(/^Synchronisé/)).toHaveCount(0);
});

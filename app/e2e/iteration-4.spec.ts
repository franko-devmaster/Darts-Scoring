import { readFile } from 'node:fs/promises';
import { expect, Page, test } from '@playwright/test';
import { addGuests, begin, option, register, throwDarts, saved } from './helpers';

const status = (page: Page) => page.getByTestId('sauvegarde');

async function playOnce(page: Page): Promise<void> {
  await register(page, ['Anna']);
  await page.goto('partie-rapide/301');
  await page.getByRole('button', { name: 'Ajouter Anna' }).click();
  await addGuests(page, ['Invitée']);
  await option(page, 'Sortie', 'Double').click();
  await begin(page);
  await throwDarts(page, 'T20 T20 T20 0 0 0 T20 T11 D14');
  await page.getByRole('button', { name: 'Retour à l’accueil' }).click();
  await expect(page.getByRole('heading', { name: 'Fléchettes' })).toBeVisible();
}

async function save(page: Page): Promise<Buffer> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Sauvegarder' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^flechettes-\d{4}-\d\d-\d\d\.json$/);
  return readFile(await download.path());
}

const choose = (page: Page, buffer: Buffer) =>
  page
    .locator('app-backup-form input[type=file]')
    .setInputFiles({ name: 'sauvegarde.json', mimeType: 'application/json', buffer });

test('sauvegarder, supprimer un joueur, restaurer : tout revient', async ({ page }) => {
  await playOnce(page);
  await page.getByRole('link', { name: 'Réglages' }).click();
  await expect(page.getByText('Aucune sauvegarde pour l’instant.')).toBeVisible();
  const file = await save(page);
  expect(file.toString()).not.toContain('Invitée');
  await expect(status(page)).toHaveText('Sauvegarde téléchargée.');
  await expect(page.getByText('Dernière sauvegarde le')).toBeVisible();

  await page.getByRole('button', { name: 'Supprimer Anna' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect(page.getByLabel('Prénom de Anna')).toHaveCount(0);

  await choose(page, file);
  const dialog = page.getByRole('dialog', { name: /1 joueur, 1 résultat\./ });
  await dialog.getByRole('button', { name: 'Remplacer' }).click();
  await expect(status(page)).toHaveText('Données restaurées.');
  await expect(page.getByLabel('Prénom de Anna')).toBeVisible();

  await page.goto('statistiques');
  await expect(page.getByRole('row', { name: /^Parties gagnées/ }).getByRole('cell')).toHaveText([
    '1',
  ]);
});

test('fusionner la sauvegarde d’un autre appareil ajoute ses parties une seule fois', async ({
  page,
  browser,
  baseURL,
}) => {
  const other = await browser.newPage({ baseURL });
  await playOnce(other);
  await other.getByRole('link', { name: 'Réglages' }).click();
  const file = await save(other);
  await other.close();

  // Anna a aussi été créée ici, séparément.
  await playOnce(page);
  await page.getByRole('link', { name: 'Réglages' }).click();
  await choose(page, file);
  await expect(page.getByRole('dialog', { name: /Fusionner ajoute 1 résultat\./ })).toBeVisible();
  await page.getByRole('button', { name: 'Fusionner' }).click();
  await expect(status(page)).toHaveText('Fusion terminée. Ajouté : 1 résultat.');
  await choose(page, file);
  await expect(page.getByRole('dialog', { name: /Fusionner n’ajoute rien/ })).toBeVisible();
  await page.getByRole('button', { name: 'Fusionner' }).click();
  await expect(status(page)).toHaveText('Fusion terminée. Ajouté : rien.');

  await page.goto('statistiques');
  await expect(page.getByRole('row', { name: /^Parties gagnées/ }).getByRole('cell')).toHaveText([
    '2',
  ]);
});

test('un fichier invalide ne change rien', async ({ page }) => {
  await register(page, ['Anna']);
  await choose(page, Buffer.from('{"app":"flechettes"}'));
  await expect(status(page)).toContainText('pas une sauvegarde valide');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByLabel('Prénom de Anna')).toBeVisible();
});

test('la restauration est refusée pendant une partie', async ({ page }) => {
  await page.goto('partie-rapide/501');
  await addGuests(page, ['Léo']);
  await option(page, 'Sortie', 'Simple').click();
  await begin(page);
  await saved(page);
  await page.goto('reglages');
  await page.getByRole('button', { name: 'Importer une sauvegarde' }).click();
  await expect(status(page)).toHaveText('Terminez ou abandonnez d’abord la partie en cours.');
});

test('l’accueil rappelle de sauvegarder après 30 jours', async ({ page }) => {
  await playOnce(page);
  const reminder = page.getByText('ne sont pas sauvegardées');
  await expect(reminder).toHaveCount(0);
  await page.clock.setFixedTime(Date.now() + 31 * 24 * 60 * 60 * 1000);
  await saved(page);
  await page.reload();
  await expect(reminder).toBeVisible();
  await page.getByRole('link', { name: 'Sauvegarder' }).click();
  await save(page);
  await expect(status(page)).toHaveText('Sauvegarde téléchargée.');
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { name: 'Fléchettes' })).toBeVisible();
  await expect(reminder).toHaveCount(0);
});

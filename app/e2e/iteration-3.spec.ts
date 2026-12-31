import { expect, Page, test } from '@playwright/test';
import { activeCard, addGuests, begin, option, register, startGame, throwDarts } from './helpers';

const stat = (page: Page, label: string) =>
  page.getByRole('row', { name: new RegExp(`^${label}`) }).getByRole('cell');

test('seuls les joueurs enregistrés ont des statistiques', async ({ page }) => {
  await register(page, ['Anna', 'Marc']);
  await page.goto('partie-en-sets');
  await page.getByRole('button', { name: 'Ajouter Anna' }).click();
  await addGuests(page, ['Invitée']);
  await page.getByRole('button', { name: 'Ajouter Marc' }).click();
  await option(page, 'Score de départ', '101').click();
  await option(page, 'Sets à gagner pour la partie', '1').click();
  await option(page, 'Manches à gagner par set', '1').click();
  await begin(page);
  await throwDarts(page, 'T20 1 0 20 20 20 T20 0 0 D20');
  await expect(page.getByRole('heading', { name: 'Anna gagne la partie' })).toBeVisible();
  await page.getByRole('button', { name: 'Retour à l’accueil' }).click();

  await page.getByRole('link', { name: 'Statistiques' }).click();
  await expect(page.getByRole('columnheader')).toHaveText(['Joueur', 'Anna', 'Marc']);
  await expect(stat(page, 'Parties jouées')).toHaveText(['1', '1']);
  await expect(stat(page, 'Parties gagnées')).toHaveText(['1', '0']);
  await expect(stat(page, 'Moyenne par volée')).toHaveText(['75,8', '60,0']);
  await expect(stat(page, 'Réussite à la finition')).toHaveCount(0);
  await page.getByRole('button', { name: 'Statistiques avancées' }).click();
  await expect(stat(page, 'Réussite à la finition')).toHaveText(['50,0 %', '-']);
  await expect(stat(page, 'Meilleure finition')).toHaveText(['40 (101 double)', '-']);

  // La préparation suivante repart de zéro.
  await page.goto('partie-rapide/501');
  await expect(page.getByRole('heading', { name: 'Joueurs de la partie (0/4)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ajouter Anna' })).toBeVisible();
  const stored = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const opening = indexedDB.open('flechettes');
        opening.onsuccess = () => {
          const names = [...opening.result.objectStoreNames];
          const transaction = opening.result.transaction(names);
          const rows: unknown[] = [];
          for (const name of names) {
            const all = transaction.objectStore(name).getAll();
            all.onsuccess = () => rows.push(all.result);
          }
          transaction.oncomplete = () => resolve(JSON.stringify(rows));
        };
      }),
  );
  expect(stored).toContain('Anna');
  expect(stored).not.toContain('Invitée');
});

test('une partie abandonnée ne compte pas, une revanche compte la partie finie', async ({
  page,
}) => {
  await register(page, ['Anna']);
  await page.goto('partie-rapide/301');
  await page.getByRole('button', { name: 'Ajouter Anna' }).click();
  await addGuests(page, ['Léo']);
  await option(page, 'Sortie', 'Double').click();
  await begin(page);
  await throwDarts(page, 'T20 T20 T20 0 0 0 T20 T11 D14');
  await page.getByRole('button', { name: 'Revanche' }).click();
  await expect(activeCard(page)).toContainText('301');
  await throwDarts(page, 'T20');
  await page.getByRole('button', { name: 'Quitter' }).click();
  await page.getByRole('button', { name: 'Abandonner' }).click();
  await page.getByRole('link', { name: 'Statistiques' }).click();
  await expect(stat(page, 'Parties jouées')).toHaveText(['1']);
  await page.getByRole('button', { name: 'Statistiques avancées' }).click();
  await expect(stat(page, 'Volées à 180')).toHaveText(['1']);
});

test('un joueur se renomme et se supprime après confirmation', async ({ page }) => {
  await page.goto('statistiques');
  await expect(page.getByText('Aucun joueur enregistré.')).toBeVisible();
  await register(page, ['Anna', 'Marc']);

  await page.getByLabel('Nouveau prénom').fill('anna');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Ce prénom est déjà utilisé.');

  await page.getByLabel('Prénom de Marc').fill('Marco');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Prénom de Marco')).toHaveValue('Marco');

  await page.getByRole('button', { name: 'Supprimer Anna' }).click();
  const dialog = page.getByRole('dialog', { name: 'Supprimer Anna et toutes ses statistiques ?' });
  await dialog.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByLabel('Prénom de Anna')).toBeVisible();
  await page.getByRole('button', { name: 'Supprimer Anna' }).click();
  await dialog.getByRole('button', { name: 'Supprimer' }).click();
  await expect(page.getByLabel('Prénom de Anna')).toHaveCount(0);

  await page.reload();
  await expect(page.getByLabel('Prénom de Marco')).toBeVisible();
  await expect(page.getByLabel('Prénom de Anna')).toHaveCount(0);
});

test('la fléchette gagnante ne clique pas sur l’écran de fin', async ({ page }) => {
  await page.addInitScript(() => {
    window.addEventListener(
      'click',
      () => document.documentElement.setAttribute('data-clicked', ''),
      true,
    );
  });
  await startGame(page, { start: 301 });
  await throwDarts(page, 'T20 T20 T20 0 0 0 T20 T11');
  await page.evaluate(() => document.documentElement.removeAttribute('data-clicked'));
  await throwDarts(page, 'D14');
  await expect(page.getByRole('heading', { name: 'Anna gagne la partie' })).toBeVisible();
  // Le navigateur envoie le clic juste après le toucher : on lui laisse le temps d'arriver.
  await page.waitForTimeout(200);
  await expect(page.locator('html')).not.toHaveAttribute('data-clicked');
});

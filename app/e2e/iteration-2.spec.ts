import { expect, Page, test } from '@playwright/test';
import { activeCard, addGuests, begin, card, option, throwDarts, saved } from './helpers';

const recap = (page: Page) => page.getByRole('status');

async function startSets(page: Page, sets: string, legs: string): Promise<void> {
  await page.goto('');
  await page.getByRole('link', { name: 'Partie en sets' }).click();
  await addGuests(page, ['Anna', 'Marc']);
  await option(page, 'Score de départ', '101').click();
  await option(page, 'Sets à gagner pour la partie', sets).click();
  await option(page, 'Manches à gagner par set', legs).click();
  await begin(page);
}

test('une partie en sets change de premier joueur et se gagne en deux sets', async ({ page }) => {
  await startSets(page, '2', '2');
  await expect(page.getByText('Set 1, manche 1')).toBeVisible();

  // Anna gagne la 1re manche ; Marc commence la 2e.
  await throwDarts(page, 'T17 50');
  await expect(recap(page)).toHaveText('Anna gagne la manche avec 101');
  await expect(page.getByText('Set 1, manche 2')).toBeVisible();
  await expect(activeCard(page)).toContainText('Marc');
  await expect(card(page, 'Anna')).toContainText(/0 set\s*1 manche/);

  // Anna gagne le set ; Marc commence le 2e, car le premier joueur change à chaque set.
  await throwDarts(page, '0 0 0 T17 50');
  await expect(recap(page)).toHaveText('Anna gagne le set avec 101');
  await expect(page.getByText('Set 2, manche 1')).toBeVisible();
  await expect(activeCard(page)).toContainText('Marc');
  await expect(card(page, 'Anna')).toContainText(/1 set\s*0 manche/);

  // Annuler traverse le changement de set.
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(page.getByText('Set 1, manche 2')).toBeVisible();
  await expect(activeCard(page)).toContainText('50');
  await throwDarts(page, '50');

  await throwDarts(page, '0 0 0 T17 50 T17 50');
  await expect(page.getByRole('heading', { name: 'Anna gagne la partie' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Anna/ })).toContainText(/Anna\s*2\s*4/);
});

test('les valeurs par défaut se règlent, et la partie ne les modifie pas', async ({ page }) => {
  await page.goto('reglages');
  await option(page, 'Score de départ', '301').click();
  await option(page, 'Sets à gagner pour la partie', '4').click();

  await saved(page);
  await page.goto('partie-en-sets');
  await expect(option(page, 'Score de départ', '301')).toHaveAttribute('aria-pressed', 'true');
  await expect(option(page, 'Sets à gagner pour la partie', '4')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await addGuests(page, ['Anna']);
  await option(page, 'Score de départ', '101').click();
  await begin(page);

  await saved(page);
  await page.goto('partie-en-sets');
  await expect(option(page, 'Score de départ', '301')).toHaveAttribute('aria-pressed', 'true');
});

test('le championnat du monde demande deux joueurs et adapte le format au tour', async ({
  page,
}) => {
  await page.goto('');
  await page.getByRole('link', { name: 'Championnat du monde' }).click();
  await addGuests(page, ['Anna']);
  await expect(page.getByText('Il faut deux joueurs.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Commencer la partie' })).toBeDisabled();
  await expect(page.getByText('3 sets à gagner')).toContainText('Pas de règle');
  await addGuests(page, ['Marc']);
  await expect(page.getByRole('button', { name: 'Ajouter l’invité' })).toBeDisabled();

  await option(page, 'Tour', 'Finale').click();
  await expect(page.getByText('7 sets à gagner')).toContainText('deux manches d’écart');
  await begin(page);
  await expect(page.getByText('501, sortie double')).toBeVisible();
  await expect(activeCard(page)).toContainText('501');
});

test('la sortie conseillée occupe les cases libres et suit la volée', async ({ page }) => {
  await startSets(page, '1', '1');
  const slot = (index: number) => page.locator('.slot').nth(index);
  await expect(page.locator('.slot.advice')).toHaveCount(2);
  await expect(slot(0)).toContainText('T17');
  await expect(slot(1)).toContainText('50');

  await throwDarts(page, 'T19');
  await expect(slot(0)).toHaveText('T19');
  await expect(slot(1)).toHaveText(/Sortie\s*4/);
  await expect(slot(2)).toHaveText(/Sortie\s*D20/);

  await throwDarts(page, '1');
  await expect(page.locator('.slot.advice')).toHaveCount(0);
});

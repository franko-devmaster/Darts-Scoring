import { expect, test } from '@playwright/test';
import { activeCard, card, startGame, throwDarts, zonePosition, saved } from './helpers';

test('un 301 se joue de bout en bout, puis se rejoue', async ({ page }) => {
  await startGame(page, { start: 301 });
  await expect(activeCard(page)).toContainText('Anna');

  await throwDarts(page, 'T20 T20 T20');
  await expect(activeCard(page)).toContainText('Marc');
  await expect(card(page, 'Anna')).toContainText('121');
  await expect(page.getByRole('status')).toHaveText('Anna : T20, T20, T20 = 180');

  await throwDarts(page, '25 50 0');
  await expect(card(page, 'Marc')).toContainText('226');
  await throwDarts(page, 'T20 T11 D14');

  await expect(page.getByRole('heading', { name: 'Anna gagne la partie' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Anna/ })).toContainText('150,5');
  await expect(page.getByRole('row', { name: /Anna/ })).toContainText('121');

  await page.getByRole('button', { name: 'Revanche' }).click();
  await expect(activeCard(page)).toContainText('Anna');
  await expect(activeCard(page)).toContainText('301');
});

test('la sortie est demandée à chaque partie', async ({ page }) => {
  await page.goto('partie-rapide/501');
  await page.getByLabel('Prénom d’un invité').fill('Anna');
  await page.keyboard.press('Enter');
  const start = page.getByRole('button', { name: 'Commencer la partie' });
  await expect(page.getByText('Choisissez la sortie.')).toBeVisible();
  await expect(start).toBeDisabled();
  await page.getByRole('button', { name: 'Simple', exact: true }).click();
  await expect(start).toBeEnabled();
});

test('une volée annulée est signalée et rend le score', async ({ page }) => {
  await startGame(page, { start: 301, players: ['Anna'] });
  await throwDarts(page, 'T20 T20 T20 T20 20 1 T20');
  await expect(page.getByRole('status')).toHaveText('Anna : volée annulée');
  await expect(activeCard(page)).toContainText('40');
});

test('Annuler revient en arrière, après un changement de joueur et après la victoire', async ({
  page,
}) => {
  await startGame(page, { start: 301, out: 'Simple' });
  await throwDarts(page, 'T20 T20 5');
  await expect(activeCard(page)).toContainText('Marc');
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(activeCard(page)).toContainText('Anna');
  await expect(activeCard(page)).toContainText('181');

  await throwDarts(page, 'T20 0 0 0 T20 T20 1');
  await expect(page.getByRole('heading', { name: 'Anna gagne la partie' })).toBeVisible();
  await page.getByRole('button', { name: 'Corriger la dernière fléchette' }).click();
  await expect(activeCard(page)).toContainText('Anna');
  await throwDarts(page, '0');
  await expect(activeCard(page)).toContainText('Marc');
});

test('glisser corrige la zone avant de lever le doigt', async ({ page }) => {
  await startGame(page);
  const wrong = await zonePosition(page, '1');
  const right = await zonePosition(page, 'T20');
  await page.mouse.move(wrong.x, wrong.y);
  await page.mouse.down();
  await expect(page.locator('.slot').first()).toHaveText('1');
  await expect(activeCard(page)).toContainText('501');
  await page.mouse.move(right.x, right.y);
  await expect(page.locator('.slot').first()).toHaveText('T20');
  await page.mouse.up();
  await expect(activeCard(page)).toContainText('441');
});

test('la partie se reprend après fermeture, se met en pause et s’abandonne', async ({ page }) => {
  await startGame(page);
  await throwDarts(page, 'T20 5');
  await expect(activeCard(page)).toContainText('436');
  await saved(page);
  await page.goto('');
  await page.getByRole('link', { name: 'Reprendre la partie en cours' }).click();
  await expect(activeCard(page)).toContainText('436');

  await page.getByRole('button', { name: 'Quitter' }).click();
  const choices = page.getByRole('dialog').getByRole('button');
  await expect(choices).toHaveText(['Continuer', 'Abandonner', 'Mettre en pause']);
  await choices.first().click();
  await expect(activeCard(page)).toContainText('436');
  await page.getByRole('button', { name: 'Quitter' }).click();
  await page.getByRole('button', { name: 'Mettre en pause' }).click();
  await page.getByRole('link', { name: 'Reprendre la partie en cours' }).click();

  await page.getByRole('button', { name: 'Quitter' }).click();
  await page.getByRole('button', { name: 'Abandonner' }).click();
  await expect(page.getByRole('heading', { name: 'Fléchettes' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Reprendre la partie en cours' })).toHaveCount(0);
});

test('commencer une partie en remplace une autre après confirmation', async ({ page }) => {
  await startGame(page);
  await throwDarts(page, 'T20');
  await saved(page);
  await page.goto('partie-rapide/301');
  await page.getByLabel('Prénom d’un invité').fill('Léo');
  await page.getByRole('button', { name: 'Ajouter l’invité' }).click();
  await page.getByRole('button', { name: 'Double', exact: true }).click();
  await page.getByRole('button', { name: 'Commencer la partie' }).click();
  await page.getByRole('button', { name: 'Remplacer' }).click();
  await expect(activeCard(page)).toContainText('Léo');
});

import { expect, Page, test } from '@playwright/test';
import {
  activeCard,
  addGuests,
  begin,
  card,
  option,
  pressKeys,
  register,
  saved,
  startGame,
  throwDarts,
} from './helpers';

/** Une vraie image, plus large que haute : bleue, avec un carré rouge au centre. */
async function picture(page: Page): Promise<Buffer> {
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 600;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#00f';
    context.fillRect(0, 0, 1200, 600);
    context.fillStyle = '#f00';
    context.fillRect(300, 0, 600, 600);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  return Buffer.from(data, 'base64');
}

async function addPhoto(page: Page, player: string, buffer: Buffer): Promise<void> {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: `Photo de ${player}` }).click(),
  ]);
  await chooser.setFiles({ name: 'photo.png', mimeType: 'image/png', buffer });
}

const photoButton = (page: Page) => page.getByRole('button', { name: 'Photo de Anna' });

test('une partie se note au tableau de chiffres, et l’iPad retient ce choix', async ({ page }) => {
  await startGame(page, { start: 301 });
  await page.getByRole('button', { name: 'Chiffres' }).tap();
  await expect(page.locator('app-board')).toHaveCount(0);
  await pressKeys(page, 'T20 20');
  await expect(activeCard(page)).toContainText('221');

  // Changer de saisie au milieu d'une volée ne perd rien.
  await page.getByRole('button', { name: 'Cible' }).tap();
  await throwDarts(page, '1');
  await expect(card(page, 'Anna')).toContainText('220');
  await page.getByRole('button', { name: 'Chiffres' }).tap();
  await pressKeys(page, '0 25 50');
  await expect(card(page, 'Marc')).toContainText('226');

  await saved(page);
  await page.reload();
  await expect(page.locator('app-keypad')).toBeVisible();

  // 220 : 180, puis Marc, puis D20. La touche gagnante ne déclenche rien sur l'écran de fin.
  await pressKeys(page, 'T20 T20 T20 0 0 0 D20');
  await expect(page.getByRole('heading', { name: 'Anna gagne la partie' })).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page).toHaveURL(/\/fin$/);
});

test('le multiplicateur revient à Simple après chaque fléchette', async ({ page }) => {
  await startGame(page);
  await page.getByRole('button', { name: 'Chiffres' }).tap();
  await pressKeys(page, 'T19');
  await expect(page.getByRole('button', { name: 'Simple', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await pressKeys(page, '19');
  await expect(activeCard(page)).toContainText('425');
});

test('les cartes montrent la dernière volée, la moyenne de la partie et les fléchettes', async ({
  page,
}) => {
  await startGame(page);
  await throwDarts(page, '20 12 5 T20 50 20 20');
  await expect(card(page, 'Marc').locator('.slot')).toHaveText(['T20', '50', '20']);
  await expect(card(page, 'Marc').locator('.total')).toHaveText('130');
  await expect(card(page, 'Marc').locator('.stats')).toContainText(
    /130,0\s*moyenne\s*3 fléchettes/,
  );
  // La volée en cours compte déjà : 57 points en 4 fléchettes.
  await expect(card(page, 'Anna').locator('.stats')).toContainText(/42,8\s*moyenne\s*4 fléchettes/);
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(card(page, 'Anna').locator('.stats')).toContainText(/37,0\s*moyenne\s*3 fléchettes/);
});

test('une volée annulée se voit sur la carte, aussi quand on joue seul', async ({ page }) => {
  await page.goto('partie-en-sets');
  await addGuests(page, ['Anna', 'Marc']);
  await option(page, 'Score de départ', '101').click();
  await begin(page);
  await throwDarts(page, 'T20 T20');
  await expect(card(page, 'Anna').locator('.total')).toHaveText('Annulée');

  await page.goto('partie-en-sets');
  await addGuests(page, ['Léo']);
  await option(page, 'Score de départ', '101').click();
  await page.getByRole('button', { name: 'Commencer la partie' }).click();
  await page.getByRole('button', { name: 'Remplacer' }).click();
  await throwDarts(page, 'T20 T20');
  await expect(page.locator('.news')).toHaveText('Volée annulée');
});

test('la photo d’un joueur se règle, se voit pendant la partie et se supprime', async ({
  page,
}) => {
  await register(page, ['Anna']);
  await addPhoto(page, 'Anna', await picture(page));
  const photo = photoButton(page).locator('img');
  await expect(photo).toBeVisible();
  // Réduite à 256 px, recadrée au centre : les bords bleus ont disparu.
  const seen = await photo.evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const [red, , blue] = context.getImageData(4, 128, 1, 1).data;
    return { size: [image.naturalWidth, image.naturalHeight], red: red > 200, blue: blue > 50 };
  });
  expect(seen).toEqual({ size: [256, 256], red: true, blue: false });

  await saved(page);
  await page.goto('partie-rapide/301');
  await page.getByRole('button', { name: 'Ajouter Anna' }).click();
  await addGuests(page, ['Léo']);
  await option(page, 'Sortie', 'Double').click();
  await begin(page);
  await expect(card(page, 'Anna').locator('img')).toBeVisible();
  await expect(card(page, 'Léo').locator('img')).toHaveCount(0);

  await saved(page);
  await page.goto('reglages');
  await photoButton(page).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer la photo' }).click();
  await expect(photo).toHaveCount(0);
});

test('la photo revient avec la sauvegarde, et un fichier illisible ne change rien', async ({
  page,
}) => {
  await register(page, ['Anna']);
  await addPhoto(page, 'Anna', Buffer.from('pas une image'));
  await expect(page.getByText('Cette photo ne peut pas être lue.')).toBeVisible();
  await expect(photoButton(page).locator('img')).toHaveCount(0);

  await addPhoto(page, 'Anna', await picture(page));
  await expect(photoButton(page).locator('img')).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Sauvegarder' }).click(),
  ]);
  const path = await download.path();
  await page.getByRole('button', { name: 'Supprimer Anna' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect(photoButton(page)).toHaveCount(0);

  await page.locator('app-backup-form input[type=file]').setInputFiles(path);
  await page.getByRole('dialog').getByRole('button', { name: 'Remplacer' }).click();
  await expect(photoButton(page).locator('img')).toBeVisible();
});

import { expect, test } from '@playwright/test';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Publie une nouvelle version : contenu modifié et manifeste du service worker recalculé. */
async function publishNewVersion(root: string): Promise<void> {
  const html = (await readFile(join(root, 'index.html'), 'utf8')).replace(
    '<title>Fléchettes</title>',
    '<title>Nouvelle version</title>',
  );
  const manifest = JSON.parse(await readFile(join(root, 'ngsw.json'), 'utf8'));
  manifest.timestamp += 1;
  manifest.hashTable['/Darts-Scoring/index.html'] = createHash('sha1').update(html).digest('hex');
  await writeFile(join(root, 'index.html'), html);
  await writeFile(join(root, 'ngsw.json'), JSON.stringify(manifest));
}

test('une mise à jour se recherche et s’installe depuis Réglages', async ({
  page,
  context,
}, info) => {
  const root = await mkdtemp(join(tmpdir(), 'flechettes-'));
  await cp('dist/flechettes/browser', root, { recursive: true });
  const port = 4320 + info.parallelIndex;
  const server = spawn('node', ['e2e/static-server.mjs'], {
    env: { ...process.env, ROOT: root, PORT: String(port) },
  });
  try {
    await once(server.stdout, 'data');
    await page.goto(`http://localhost:${port}/Darts-Scoring/`);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await page.getByRole('link', { name: 'Réglages' }).click();

    const search = page.getByRole('button', { name: 'Rechercher une mise à jour' });
    const status = page.getByTestId('mise-a-jour');
    await search.click();
    await expect(status).toHaveText('L’application est à jour.');

    await context.setOffline(true);
    await search.click();
    await expect(status).toHaveText('Recherche impossible. Vérifiez la connexion.');
    await context.setOffline(false);

    await publishNewVersion(root);
    await search.click();
    await expect(status).toHaveText('Une nouvelle version est prête.');
    await expect(page).toHaveTitle('Fléchettes');
    await page.getByRole('button', { name: 'Installer la mise à jour' }).click();
    await expect(page).toHaveTitle('Nouvelle version');
    await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();
  } finally {
    server.kill();
    await rm(root, { recursive: true, force: true });
  }
});

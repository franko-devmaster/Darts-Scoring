// Build de production servi sous /Darts-Scoring/, avec le commit affiché dans Réglages.
import { spawnSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';

const commit = process.env.BUILD_COMMIT ?? 'local';
const build = spawnSync(
  'npx',
  ['ng', 'build', '--base-href', '/Darts-Scoring/', '--define', `BUILD_COMMIT='${commit}'`],
  { stdio: 'inherit' },
);
if (build.status !== 0) process.exit(build.status ?? 1);

// GitHub Pages sert 404.html pour les routes profondes : on y met l'application.
const dist = new URL('../dist/flechettes/browser/', import.meta.url);
copyFileSync(new URL('index.html', dist), new URL('404.html', dist));

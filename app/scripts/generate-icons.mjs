// Icônes et écrans de lancement de l'iPad mini 6. À relancer si le dessin change : npm run icons
import { chromium } from '@playwright/test';

const out = new URL('../public/icons/', import.meta.url).pathname;
const wedges = (inner, outer, colors) =>
  Array.from({ length: 20 }, (_, i) => {
    const at = (r, a) => `${r * Math.sin(a)} ${-r * Math.cos(a)}`;
    const from = ((i - 0.5) * Math.PI) / 10;
    const to = ((i + 0.5) * Math.PI) / 10;
    return `<path fill="${colors[i % 2]}" d="M${at(inner, from)}A${inner} ${inner} 0 0 1 ${at(inner, to)}L${at(outer, to)}A${outer} ${outer} 0 0 0 ${at(outer, from)}Z"/>`;
  }).join('');
const singles = ['#17191a', '#efe3c4'];
const multiples = ['#c5301f', '#1f8a55'];
const board = `<circle r="320" fill="#0c0e0e"/>${wedges(74, 128, singles)}${wedges(128, 180, multiples)}${wedges(180, 248, singles)}${wedges(248, 300, multiples)}<circle r="74" fill="#1f8a55"/><circle r="34" fill="#c5301f"/>`;

const images = [
  { name: 'icon-180', width: 180, height: 180, board: 0.86 },
  { name: 'icon-192', width: 192, height: 192, board: 0.86 },
  { name: 'icon-512', width: 512, height: 512, board: 0.86 },
  { name: 'icon-maskable-512', width: 512, height: 512, board: 0.7 },
  { name: 'splash-1488x2266', width: 1488, height: 2266, board: 0.4 },
  { name: 'splash-2266x1488', width: 2266, height: 1488, board: 0.4 },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { name, width, height, board: share } of images) {
  const size = Math.round(Math.min(width, height) * share);
  await page.setViewportSize({ width, height });
  await page.setContent(
    `<body style="margin:0;height:100vh;display:grid;place-items:center;background:#12382b"><svg width="${size}" height="${size}" viewBox="-320 -320 640 640">${board}</svg>`,
  );
  await page.screenshot({ path: `${out}${name}.png` });
}
await browser.close();

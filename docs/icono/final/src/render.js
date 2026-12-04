/* global __dirname */
// render.js — exact-size PNG exports with headless Chromium (sRGB). Opaque files are flattened to RGB later.
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path');
const ROOT = path.join(__dirname, '..'),
  B = path.join(ROOT, 'build'),
  O = path.join(ROOT, 'png');
const jobs = [
  ['icon.svg', 'icon.png', 1024, false],
  ['icon-dark.svg', 'icon-dark.png', 1024, true],
  ['icon-tinted.svg', 'icon-tinted.png', 1024, false],
  ['adaptive-icon.svg', 'adaptive-icon.png', 1024, true],
  ['adaptive-bg.svg', 'adaptive-bg.png', 1024, false],
  ['monochrome-icon.svg', 'monochrome-icon.png', 1024, true],
  ['splash-icon.svg', 'splash-icon.png', 1024, true],
  ...[120, 152, 167, 180, 192, 512].map((n) => [
    'icon.svg',
    `icon-${n}.png`,
    n,
    false,
  ]),
  ['icon-maskable-512.svg', 'icon-maskable-512.png', 512, false],
  ['favicon.svg', 'favicon.png', 48, true],
  // board-only extras
  ['favicon.svg', '_favicon-16.png', 16, true],
  ['favicon.svg', '_favicon-32.png', 32, true],
];
(async () => {
  const browser = await chromium.launch();
  for (const [src, out, n, transparent] of jobs) {
    const page = await browser.newPage({
      viewport: { width: n, height: n },
      deviceScaleFactor: 1,
    });
    const svg = fs.readFileSync(path.join(B, src), 'utf8');
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg style="display:block;width:${n}px;height:${n}px" `)}</body></html>`,
    );
    await page.screenshot({
      path: path.join(O, out),
      omitBackground: transparent,
      clip: { x: 0, y: 0, width: n, height: n },
    });
    await page.close();
  }
  await browser.close();
})();

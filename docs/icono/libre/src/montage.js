// montage.js out.png file1.svg file2.svg ... : render SVGs side by side on white at 300px (+ 48px & 24px) using Playwright
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
(async () => {
  const [out, ...files] = process.argv.slice(2);
  const cells = files.map(f => {
    const s = fs.readFileSync(f, 'utf8').replace(/<\?xml[^>]*>/, '');
    const b64 = Buffer.from(s).toString('base64');
    const src = `data:image/svg+xml;base64,${b64}`;
    return `<div class="c"><img src="${src}" width="300" height="300"><div class="s"><img src="${src}" width="48"><img src="${src}" width="24"><img src="${src}" width="16"></div><p>${path.basename(f)}</p></div>`;
  }).join('');
  const html = `<html><body style="margin:0;background:#fff;font:12px sans-serif"><div style="display:flex;flex-wrap:wrap;gap:16px;padding:16px">${cells}</div>
  <style>.c{width:300px}.s{display:flex;gap:12px;align-items:center;margin-top:6px}p{margin:4px 0}</style></body></html>`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: Math.min(files.length, 4) * 316 + 16, height: 400 }, deviceScaleFactor: 1 });
  await page.setContent(html); await page.waitForTimeout(200);
  await page.screenshot({ path: out, fullPage: true });
  await browser.close();
})();

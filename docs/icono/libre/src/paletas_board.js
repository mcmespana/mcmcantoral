// board.js — colour board: each concept as a finished icon, on phone home screens (light/dark),
// under iOS squircle and Android circle/squircle masks (adaptive fg+bg), and its monochrome/themed variant.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const FINAL = path.join(__dirname, '..', 'final');
const OUTDIR = path.join(__dirname, '..', 'board');
const concepts = [
  ['a-coro', 'A · Coro', 'Un coro cuyas alturas dibujan una melodía; el del centro (amarillo) dirige.'],
  ['b-fogata', 'B · Fogata', 'Tres lenguas de fuego, un solo fuego: Pentecostés y la hoguera del campamento.'],
  ['c-cuerdas', 'C · Seis cuerdas', 'Una C hecha con las seis cuerdas de la guitarra, en colores de atardecer.'],
  ['d-pajaro', 'D · Pájaro cantor', 'Un pajarito que canta a pleno pico: la mascota del cantoral.'],
];
const uri = f => 'data:image/svg+xml;base64,' + Buffer.from(fs.readFileSync(path.join(FINAL, f), 'utf8')).toString('base64');
// iOS-like continuous corner: superellipse n=5
function squirclePath(n = 5, N = 200) {
  let d = '';
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
    const x = 0.5 + 0.5 * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    const y = 0.5 + 0.5 * Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
    d += (i ? 'L' : 'M') + x.toFixed(4) + ' ' + y.toFixed(4);
  }
  return d + 'Z';
}
const SQ = squirclePath(5), SQA = squirclePath(3.2); // Android "squircle" mask is rounder
const dummyCols = ['#4A90E2', '#34C759', '#FF9500', '#AF52DE', '#8E8E93', '#FF2D55', '#5AC8FA', '#FFCC00', '#30B0C7', '#A2845E', '#64D2FF'];
const dummyGlyph = i => ['<circle cx="50" cy="50" r="20" fill="#fff"/>', '<rect x="30" y="30" width="40" height="40" rx="6" fill="#fff"/>',
  '<path d="M50 28 L74 70 H26Z" fill="#fff"/>', '<path d="M30 50 H70 M50 30 V70" stroke="#fff" stroke-width="10" stroke-linecap="round"/>'][i % 4];
const dummy = (i, size) => `<svg width="${size}" height="${size}" viewBox="0 0 100 100"><clipPath id="dq${i}${size}" clipPathUnits="objectBoundingBox"><path d="${SQ}"/></clipPath><g clip-path="url(#dq${i}${size})"><rect width="100" height="100" fill="${dummyCols[i % dummyCols.length]}"/>${dummyGlyph(i)}</g></svg>`;
let uid = 0;
function ios(src, size) { const id = 'q' + (uid++); return `<svg width="${size}" height="${size}" viewBox="0 0 1 1"><clipPath id="${id}" clipPathUnits="objectBoundingBox"><path d="${SQ}"/></clipPath><image href="${src}" width="1" height="1" clip-path="url(#${id})"/></svg>`; }
// Android adaptive: layers are 108dp, the mask shows the central 72dp → draw layers at 1.5× and centre.
function android(fg, bg, size, shape) {
  const id = 'm' + (uid++);
  const clip = shape === 'circle' ? `<circle cx="0.5" cy="0.5" r="0.5"/>` : `<path d="${SQA}"/>`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 1 1"><clipPath id="${id}" clipPathUnits="userSpaceOnUse">${clip}</clipPath><g clip-path="url(#${id})">${bg ? `<image href="${bg}" x="-0.25" y="-0.25" width="1.5" height="1.5"/>` : ''}<image href="${fg}" x="-0.25" y="-0.25" width="1.5" height="1.5"/></g></svg>`;
}
// themed: tint the monochrome layer (alpha) with CSS mask
function themed(mono, size, bgc, fgc, shape) {
  const r = shape === 'circle' ? '50%' : '28%';
  return `<div style="width:${size}px;height:${size}px;border-radius:${r};background:${bgc};position:relative;overflow:hidden"><div style="position:absolute;left:-25%;top:-25%;width:150%;height:150%;background:${fgc};-webkit-mask:url(${mono}) center/contain no-repeat;mask:url(${mono}) center/contain no-repeat"></div></div>`;
}
function iosTinted(mono, size) { // iOS 18 tinted: dark tile + glyph in tint colour
  return `<div style="width:${size}px;height:${size}px;clip-path:path('${SQ.replace(/[\d.]+/g, v => (parseFloat(v) * size).toFixed(1))}');background:linear-gradient(#2a2a2e,#111114);position:relative"><div style="position:absolute;left:-12%;top:-12%;width:124%;height:124%;background:linear-gradient(#F6D9A8,#E8B86A);-webkit-mask:url(${mono}) center/contain no-repeat;mask:url(${mono}) center/contain no-repeat"></div></div>`;
}
function grid(cells, dark, label) {
  const bg = dark ? 'linear-gradient(160deg,#1c1c2b,#0b0b10)' : 'linear-gradient(160deg,#dfe9f5,#f6efe6)';
  const tc = dark ? '#f2f2f2' : '#1b1b1b';
  return `<div class="phone" style="background:${bg}"><div class="grid">${cells.map(([html, name]) => `<div class="app">${html}<span style="color:${tc}">${name}</span></div>`).join('')}</div><div class="cap">${label}</div></div>`;
}

const V = JSON.parse(fs.readFileSync(path.join(FINAL, 'paletas.json'), 'utf8'));
const notes = {
 'a-coro-azul-profundo': 'Azul de marca #006CB0 de fondo, cantores en celeste #9BD9EC y el que dirige en blanco.',
 'a-coro-azul-blanco': 'Fondo blanco; los cantores van de celeste #9BD9EC a cielo #31AADF y el que dirige en azul #006CB0.',
 'a-coro-azul-marino': 'Marino #1E317E (el del óvalo) con cielo #31AADF y celeste; el que dirige en blanco.',
 'a-coro-ambar-tinta': 'Tinta #0D0C0A; la luz sale del que dirige (#FFE38A) y se apaga hacia los lados: ámbar #FFBE2E → #9A5B00.',
 'a-coro-ambar-crema': 'Como la interfaz: tinta, cantores en crema #F5F0E6 (texto) y el que dirige en ámbar #FFBE2E (acento).',
 'a-coro-ambar-fondo': 'Fondo ámbar #FFBE2E/#FFC23D, cantores en tinta #1A1404 y el que dirige en papel #FAF7F0.',
 'a-coro-azul-cruz': 'Extra: el que dirige abre los brazos; dirige y a la vez dibuja una cruz discreta, como la M de Consolación.',
};
function row(key) {
  const icon = uri(`${key}-icon.svg`), dark = uri(`${key}-icon-dark.svg`), fg = uri(`${key}-adaptive-fg.svg`),
    bg = uri(`${key}-adaptive-bg.svg`), mono = uri(`${key}-mono.svg`);
  const S = 60, M = 92;
  const sq = n => SQ.replace(/[\d.]+/g, v => (parseFloat(v) * n).toFixed(1));
  const light = grid([[dummy(0, S), 'Fotos'], [ios(icon, S), 'Cantoral'], [dummy(2, S), 'Notas'], [android(fg, bg, S, 'circle'), 'Cantoral']], false, 'claro · iOS y Android');
  const drk = grid([[dummy(4, S), 'Ajustes'], [ios(dark, S), 'Cantoral'], [iosTinted(mono, S), 'tintado'], [themed(mono, S, '#24324A', '#C9DAF8', 'circle'), 'temático']], true, 'oscuro · tintado · temático');
  return `<section><div class="head"><img src="${icon}" width="230" height="230" class="big"><div class="info"><h2>${V[key]}</h2><p class="idea">${notes[key]}</p>
   <div class="masks"><div><img src="${icon}" width="${M}" style="clip-path:path('${sq(M)}')"><p>iOS</p></div>
   <div><img src="${dark}" width="${M}" style="clip-path:path('${sq(M)}')"><p>iOS oscuro</p></div>
   <div>${android(fg, bg, M, 'circle')}<p>Android círculo</p></div><div>${android(fg, bg, M, 'squircle')}<p>Android squircle</p></div>
   <div>${themed(mono, M, '#D9E3F7', '#1F3A6B', 'circle')}<p>temático claro</p></div></div></div>
   <div class="phones">${light}${drk}</div></div></section>`;
}
(async () => {
  const css = `body{margin:0;background:#f4f2ee;font:14px -apple-system,Segoe UI,Roboto,sans-serif;color:#1b1b1b}
  h1{font-size:30px;margin:0 0 4px} h3{font-size:20px;margin:26px 0 12px} .sub{color:#555;margin:0 0 8px;max-width:1500px}
  .wrap{padding:36px 40px} section{background:#fff;border-radius:20px;padding:22px;margin-bottom:16px;box-shadow:0 1px 3px rgba(0,0,0,.06)}
  .head{display:flex;gap:24px;align-items:center} .big{border-radius:18px;box-shadow:0 2px 10px rgba(0,0,0,.14)}
  .info{width:600px} h2{margin:0 0 6px;font-size:21px} .idea{margin:0 0 14px;color:#444;font-size:14px}
  .masks{display:flex;gap:14px} .masks p{margin:5px 0 0;font-size:11px;color:#777;text-align:center}
  .phones{display:flex;flex-direction:column;gap:10px;flex:1} .phone{border-radius:22px;padding:14px 12px 8px}
  .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;justify-items:center}
  .app{display:flex;flex-direction:column;align-items:center;gap:4px} .app span{font-size:11px} .cap{font-size:11px;color:#888;text-align:center;margin-top:6px}`;
  const blues = ['a-coro-azul-profundo','a-coro-azul-blanco','a-coro-azul-marino'], amb = ['a-coro-ambar-tinta','a-coro-ambar-crema','a-coro-ambar-fondo'];
  const html = `<html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="wrap"><h1>A · Coro — dos paletas</h1>
   <p class="sub">Arriba, los azules de «Consolación» tomados de los logotipos oficiales (#006CB0, #9BD9EC, #31AADF, #1E317E). Abajo, la paleta de la app (constants/theme.ts: tinta #0D0C0A, tarjeta #1B1915, ámbar #FFBE2E / #FFC23D, crema #F5F0E6). Pantallas de inicio a 60 pt.</p>
   <h3>Azules de marca</h3>${blues.map(row).join('')}<h3>Paleta de la app (tinta + ámbar)</h3>${amb.map(row).join('')}<h3>Extra</h3>${row('a-coro-azul-cruz')}</div></body></html>`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 2 });
  await page.setContent(html); await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUTDIR, 'a-paletas.png'), fullPage: true });
  await browser.close();
})();

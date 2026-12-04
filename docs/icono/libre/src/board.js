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
function row([key, title, idea]) {
  const icon = uri(`${key}-icon.svg`), dark = uri(`${key}-icon-dark.svg`), fg = uri(`${key}-adaptive-fg.svg`),
    bg = uri(`${key}-adaptive-bg.svg`), mono = uri(`${key}-mono.svg`);
  const S = 60;
  const iosLight = grid([[dummy(0, S), 'Fotos'], [dummy(1, S), 'Mapas'], [ios(icon, S), 'Cantoral'], [dummy(2, S), 'Notas'], [dummy(3, S), 'Música'], [dummy(5, S), 'Tiempo'], [dummy(6, S), 'Correo'], [dummy(7, S), 'Biblia']], false, 'iOS · claro · 60 pt');
  const iosDark = grid([[dummy(4, S), 'Ajustes'], [dummy(8, S), 'Cámara'], [ios(dark, S), 'Cantoral'], [dummy(9, S), 'Podcasts'], [dummy(10, S), 'Reloj'], [dummy(1, S), 'Mapas'], [iosTinted(mono, S), 'tintado'], [dummy(3, S), 'Música']], true, 'iOS · oscuro (+ versión tintada)');
  const andLight = grid([[android(fg, bg, S, 'circle'), 'Cantoral'], [android(fg, bg, S, 'squircle'), 'Cantoral'], [themed(mono, S, '#D9E3F7', '#1F3A6B', 'circle'), 'temático'], [themed(mono, S, '#F3E3CF', '#5A3A12', 'squircle'), 'temático']], false, 'Android · claro');
  const andDark = grid([[android(fg, bg, S, 'circle'), 'Cantoral'], [android(fg, bg, S, 'squircle'), 'Cantoral'], [themed(mono, S, '#24324A', '#C9DAF8', 'circle'), 'temático'], [themed(mono, S, '#3B2A1E', '#FFD9A8', 'squircle'), 'temático']], true, 'Android · oscuro');
  const masks = `<div class="masks">
      <div><img src="${icon}" width="120" style="clip-path:path('${SQ.replace(/[\d.]+/g, v => (parseFloat(v) * 120).toFixed(1))}')"><p>máscara iOS</p></div>
      <div>${android(fg, bg, 120, 'circle')}<p>Android círculo</p></div>
      <div>${android(fg, bg, 120, 'squircle')}<p>Android squircle</p></div>
      <div style="position:relative">${android(fg, bg, 120, 'circle')}<svg width="120" height="120" viewBox="0 0 108 108" style="position:absolute;left:0;top:0"><circle cx="54" cy="54" r="49.5" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="3 3"/></svg><p>zona segura 66 dp</p></div>
      <div><div style="width:120px;height:120px;background:#eee;border-radius:12px;display:flex;align-items:center;justify-content:center"><img src="${fg}" width="120" height="120"></div><p>primer plano solo</p></div>
      <div><div style="width:120px;height:120px;background:#eee;border-radius:12px;display:flex;align-items:center;justify-content:center"><img src="${mono}" width="120" height="120"></div><p>capa monocroma</p></div>
    </div>`;
  return `<section><div class="head"><img src="${icon}" width="300" height="300" class="big"><div><h2>${title}</h2><p class="idea">${idea}</p>${masks}</div></div>
    <div class="phones">${iosLight}${iosDark}</div><div class="phones">${andLight}${andDark}</div></section>`;
}
(async () => {
  const css = `body{margin:0;background:#f4f2ee;font:14px -apple-system,Segoe UI,Roboto,sans-serif;color:#1b1b1b}
  h1{font-size:30px;margin:0 0 4px} .sub{color:#666;margin:0 0 24px}
  .wrap{padding:36px 40px} section{background:#fff;border-radius:20px;padding:28px;margin-bottom:28px;box-shadow:0 1px 3px rgba(0,0,0,.06)}
  .head{display:flex;gap:28px} .big{border-radius:20px;box-shadow:0 2px 10px rgba(0,0,0,.12)} h2{margin:4px 0 6px;font-size:24px} .idea{margin:0 0 18px;color:#444;font-size:15px}
  .masks{display:flex;gap:18px;flex-wrap:wrap} .masks p{margin:6px 0 0;font-size:11px;color:#777;text-align:center}
  .phones{display:flex;gap:18px;margin-top:22px} .phone{border-radius:28px;padding:22px 18px 12px;flex:1}
  .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px 8px;justify-items:center}
  .app{display:flex;flex-direction:column;align-items:center;gap:5px} .app span{font-size:11px}
  .cap{font-size:11px;color:#888;text-align:center;margin-top:12px}`;
  const one = c => `<html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="wrap">${row(c)}</div></body></html>`;
  const all = `<html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="wrap"><h1>MCM Cantoral — tablero de color</h1><p class="sub">Cada concepto como icono terminado (1024 px), en pantallas de inicio a tamaño real (60 pt), con máscaras de iOS y Android y su versión monocroma/temática.</p>${concepts.map(row).join('')}</div></body></html>`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  fs.writeFileSync(path.join(OUTDIR, 'colour-board.html'), all);
  await page.setContent(all); await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUTDIR, 'colour-board.png'), fullPage: true });
  for (const c of concepts) {
    await page.setContent(one(c)); await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUTDIR, `colour-${c[0]}.png`), fullPage: true });
  }
  await browser.close();
})();

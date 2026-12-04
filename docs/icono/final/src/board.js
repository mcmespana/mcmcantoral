/* global __dirname */
// board.js — final check board (rendered at DPR 1 so every export is shown at real pixel size)
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path');
const ROOT = path.join(__dirname, '..'),
  O = path.join(ROOT, 'png');
const u = (f) =>
  'data:image/png;base64,' +
  fs.readFileSync(path.join(O, f)).toString('base64');
function sq(n = 5, N = 160) {
  let d = '';
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * 2 * Math.PI,
      c = Math.cos(t),
      s = Math.sin(t);
    d +=
      (i ? 'L' : 'M') +
      (0.5 + 0.5 * Math.sign(c) * Math.abs(c) ** (2 / n)).toFixed(4) +
      ' ' +
      (0.5 + 0.5 * Math.sign(s) * Math.abs(s) ** (2 / n)).toFixed(4);
  }
  return d + 'Z';
}
const SQ = sq(5),
  SQA = sq(3.2);
const scaled = (d, n) =>
  d.replace(/[\d.]+/g, (v) => (parseFloat(v) * n).toFixed(1));
const iosTile = (img, n, extraBg = '') =>
  `<div style="width:${n}px;height:${n}px;clip-path:path('${scaled(SQ, n)}');background:${extraBg || 'transparent'}"><img src="${img}" width="${n}" height="${n}" style="display:block"></div>`;
const iosDark = (n) =>
  iosTile(u('icon-dark.png'), n, 'linear-gradient(#3a3a3e,#121214)');
const iosTint = (n, tint) =>
  `<div style="width:${n}px;height:${n}px;clip-path:path('${scaled(SQ, n)}');background:linear-gradient(#2b2b2f,#0e0e10);position:relative"><div style="position:absolute;inset:0;background:${tint};-webkit-mask:url(${u('icon-tinted.png')}) center/cover;mask:url(${u('icon-tinted.png')}) center/cover;mask-mode:luminance"></div></div>`;
let id = 0;
const andr = (n, shape) => {
  const k = 'c' + id++;
  const clip =
    shape === 'circle'
      ? '<circle cx=".5" cy=".5" r=".5"/>'
      : `<path d="${SQA}"/>`;
  return `<svg width="${n}" height="${n}" viewBox="0 0 1 1"><clipPath id="${k}" clipPathUnits="userSpaceOnUse">${clip}</clipPath><g clip-path="url(#${k})"><image href="${u('adaptive-bg.png')}" x="-.25" y="-.25" width="1.5" height="1.5"/><image href="${u('adaptive-icon.png')}" x="-.25" y="-.25" width="1.5" height="1.5"/></g></svg>`;
};
const themed = (n, bg, fg) =>
  `<div style="width:${n}px;height:${n}px;border-radius:50%;background:${bg};position:relative;overflow:hidden"><div style="position:absolute;left:-25%;top:-25%;width:150%;height:150%;background:${fg};-webkit-mask:url(${u('monochrome-icon.png')}) center/contain no-repeat;mask:url(${u('monochrome-icon.png')}) center/contain no-repeat"></div></div>`;
const dummy = (i, n) =>
  `<div style="width:${n}px;height:${n}px;clip-path:path('${scaled(SQ, n)}');background:${['#4A90E2', '#34C759', '#FF9500', '#AF52DE', '#8E8E93', '#FF2D55', '#5AC8FA'][i % 7]}"></div>`;
const dummyR = (i, n) =>
  `<div style="width:${n}px;height:${n}px;border-radius:50%;background:${['#4A90E2', '#34C759', '#FF9500', '#AF52DE', '#8E8E93'][i % 5]}"></div>`;
const app = (html, name, c) =>
  `<div class="app">${html}<span style="color:${c}">${name}</span></div>`;
const screen = (bg, c, cells, cap) =>
  `<div class="scr" style="background:${bg}"><div class="g">${cells.map(([h, n]) => app(h, n, c)).join('')}</div><p class="cap" style="color:${c}">${cap}</p></div>`;
const exp = (f, show, label) =>
  `<figure><div class="chk" style="width:${show}px;height:${show}px"><img src="${u(f)}" width="${show}" height="${show}"></div><figcaption><b>${f}</b><br>${label}</figcaption></figure>`;
const N = 60;
const html = `<html><head><meta charset="utf-8"><style>
body{margin:0;background:#f3f1ec;font:13px -apple-system,Segoe UI,Roboto,sans-serif;color:#1b1b1b} .w{padding:32px 36px}
h1{font-size:28px;margin:0 0 4px} h2{font-size:18px;margin:28px 0 12px} .sub{color:#555;margin:0}
.sw{display:flex;gap:10px;margin-top:14px} .sw div{display:flex;align-items:center;gap:6px;background:#fff;border-radius:8px;padding:6px 10px} .sw i{display:inline-block;width:22px;height:22px;border-radius:5px;border:1px solid #0002}
.row{display:flex;flex-wrap:wrap;gap:22px;align-items:flex-end;background:#fff;border-radius:16px;padding:20px}
figure{margin:0} figcaption{font-size:11px;color:#666;margin-top:6px;line-height:1.35}
.chk{background:repeating-conic-gradient(#d9d9d9 0 25%,#f4f4f4 0 50%) 0 0/16px 16px}
.scrs{display:flex;gap:16px;flex-wrap:wrap} .scr{border-radius:26px;padding:20px 16px 10px;width:330px}
.g{display:grid;grid-template-columns:repeat(4,1fr);gap:14px 4px;justify-items:center} .app{display:flex;flex-direction:column;align-items:center;gap:4px} .app span{font-size:11px}
.cap{font-size:11px;text-align:center;opacity:.7;margin:10px 0 0}
.phone{width:300px;height:620px;border-radius:40px;background:#1E317E;display:flex;align-items:center;justify-content:center;position:relative;box-shadow:0 0 0 8px #111}
.phone .st{position:absolute;top:14px;left:26px;right:26px;display:flex;justify-content:space-between;font-size:12px;font-weight:600}
.tabbar{background:#dee1e6;border-radius:12px 12px 0 0;padding:8px 8px 0;display:flex;gap:4px;width:640px}
.tab{background:#fff;border-radius:10px 10px 0 0;padding:8px 12px;display:flex;align-items:center;gap:8px;width:220px;font-size:12px}
.tab.off{background:transparent}
.dark .tabbar{background:#202124} .dark .tab{background:#35363a;color:#e8eaed} .dark .tab.off{background:transparent}
.pix img{image-rendering:pixelated}
</style></head><body><div class="w">
<h1>MCM Cantoral — icono final · Seis cuerdas (marino)</h1>
<p class="sub">Tablero renderizado a 1× (píxeles reales). Las exportaciones de 1024 px se muestran al 25 %; las web pequeñas y el favicon, a su tamaño real.</p>
<div class="sw"><div><i style="background:#1E317E"></i>#1E317E marino</div><div><i style="background:#2A3F8E"></i>#2A3F8E luz superior</div><div><i style="background:#31AADF"></i>#31AADF cielo</div><div><i style="background:#55BDE5"></i>#55BDE5</div><div><i style="background:#9BD9EC"></i>#9BD9EC celeste</div><div><i style="background:#BCE6F3"></i>#BCE6F3</div><div><i style="background:#DDF3F9"></i>#DDF3F9</div><div><i style="background:#FFFFFF"></i>#FFFFFF</div></div>

<h2>Exportaciones (1024 px al 25 %)</h2>
<div class="row">${exp('icon.png', 256, '1024 · opaco, sin alfa')}${exp('icon-dark.png', 256, '1024 · iOS oscuro, transparente')}${exp('icon-tinted.png', 256, '1024 · iOS tintado, gris sobre negro')}${exp('adaptive-icon.png', 256, '1024 · Android primer plano')}${exp('adaptive-bg.png', 256, '1024 · Android fondo')}${exp('monochrome-icon.png', 256, '1024 · Android monocromo')}${exp('splash-icon.png', 256, '1024 · splash, transparente')}</div>
<h2>Web a tamaño real</h2>
<div class="row">${[120, 152, 167, 180, 192].map((n) => exp(`icon-${n}.png`, n, `${n} px`)).join('')}${exp('icon-512.png', 256, '512 px (al 50 %)')}${exp('icon-maskable-512.png', 256, '512 maskable (al 50 %)')}<figure><div style="position:relative;width:256px;height:256px"><img src="${u('icon-maskable-512.png')}" width="256" style="clip-path:circle(40% at 50% 50%)"></div><figcaption><b>maskable</b> recortado a la zona segura del 80 %</figcaption></figure>${exp('favicon.png', 48, '48 px')}</div>

<h2>iOS — claro, oscuro, tintado (60 pt)</h2>
<div class="scrs">
${screen(
  'linear-gradient(160deg,#dbe6f4,#f7efe4)',
  '#1b1b1b',
  [
    [dummy(0, N), 'Fotos'],
    [iosTile(u('icon.png'), N), 'Cantoral'],
    [dummy(1, N), 'Mapas'],
    [dummy(2, N), 'Notas'],
    [dummy(3, N), 'Música'],
    [dummy(4, N), 'Ajustes'],
    [dummy(5, N), 'Tiempo'],
    [dummy(6, N), 'Correo'],
  ],
  'claro · icon.png',
)}
${screen(
  'linear-gradient(160deg,#1b1c2a,#07070b)',
  '#f2f2f2',
  [
    [dummy(0, N), 'Fotos'],
    [iosDark(N), 'Cantoral'],
    [dummy(1, N), 'Mapas'],
    [dummy(2, N), 'Notas'],
    [dummy(3, N), 'Música'],
    [dummy(4, N), 'Ajustes'],
    [dummy(5, N), 'Tiempo'],
    [dummy(6, N), 'Correo'],
  ],
  'oscuro · icon-dark.png sobre el fondo del sistema',
)}
${screen(
  'linear-gradient(160deg,#20242c,#0a0b0e)',
  '#f2f2f2',
  [
    [iosTint(N, '#F2C98B'), 'Cantoral'],
    [iosTint(N, '#9CC6FF'), 'Cantoral'],
    [iosTint(N, '#B9E7A6'), 'Cantoral'],
    [iosTint(N, '#F5A3B8'), 'Cantoral'],
  ],
  'tintado · icon-tinted.png con cuatro tintes',
)}
</div>
<h2>Android — círculo, squircle, temático</h2>
<div class="scrs">
${screen(
  'linear-gradient(160deg,#e3e9f3,#f4efe8)',
  '#1b1b1b',
  [
    [dummyR(0, N), 'Fotos'],
    [andr(N, 'circle'), 'Cantoral'],
    [andr(N, 'squircle'), 'Cantoral'],
    [themed(N, '#D9E3F7', '#1F3A6B'), 'Temático'],
  ],
  'claro',
)}
${screen(
  'linear-gradient(160deg,#1b1c2a,#07070b)',
  '#f2f2f2',
  [
    [dummyR(1, N), 'Mapas'],
    [andr(N, 'circle'), 'Cantoral'],
    [andr(N, 'squircle'), 'Cantoral'],
    [themed(N, '#24324A', '#C9DAF8'), 'Temático'],
  ],
  'oscuro',
)}
<div class="scr" style="background:#fff"><div class="g">${[andr(96, 'circle'), andr(96, 'squircle'), `<div style="position:relative">${andr(96, 'circle')}<svg width="96" height="96" viewBox="0 0 72 72" style="position:absolute;left:0;top:0"><circle cx="36" cy="36" r="33" fill="none" stroke="#fff" stroke-dasharray="2 2" stroke-width=".6"/></svg></div>`].map((h) => `<div class="app">${h}</div>`).join('')}</div><p class="cap">96 px · la línea discontinua es la zona segura de 66 dp</p></div>
</div>
<h2>Splash (#1E317E, icono a 200 px de ancho)</h2>
<div style="display:flex;gap:40px;padding:10px 8px">
<div class="phone"><div class="st" style="color:#fff"><span>9:41</span><span>●●●</span></div><img src="${u('splash-icon.png')}" width="200"></div>
<div class="phone"><div class="st" style="color:#fff"><span>9:41</span><span>●●●</span></div><img src="${u('splash-icon.png')}" width="200"></div>
</div>
<h2>Pestaña del navegador (favicon a 16 px, y 16/32/48)</h2>
<div style="display:flex;gap:24px;align-items:flex-start">
<div><div class="tabbar"><div class="tab"><img src="${u('_favicon-16.png')}" width="16" height="16">MCM Cantoral</div><div class="tab off">Otra pestaña</div></div></div>
<div class="dark"><div class="tabbar"><div class="tab"><img src="${u('_favicon-16.png')}" width="16" height="16">MCM Cantoral</div><div class="tab off">Otra pestaña</div></div></div>
</div>
<div class="row" style="margin-top:14px">${exp('_favicon-16.png', 16, '16')}${exp('_favicon-32.png', 32, '32')}${exp('favicon.png', 48, '48')}<figure class="pix"><img src="${u('_favicon-16.png')}" width="96" height="96"><figcaption>16 px ampliado ×6</figcaption></figure><figure class="pix"><img src="${u('_favicon-32.png')}" width="96" height="96"><figcaption>32 px ampliado ×3</figcaption></figure><figure class="pix"><img src="${u('favicon.png')}" width="96" height="96"><figcaption>48 px ampliado ×2</figcaption></figure></div>
</div></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({
    viewport: { width: 1480, height: 900 },
    deviceScaleFactor: 1,
  });
  await p.setContent(html);
  await p.waitForTimeout(500);
  await p.screenshot({
    path: path.join(ROOT, 'board', 'final.png'),
    fullPage: true,
  });
  await b.close();
})();

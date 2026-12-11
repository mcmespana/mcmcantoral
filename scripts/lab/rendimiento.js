#!/usr/bin/env node
/**
 * Laboratorio de rendimiento: abrir canciones en el atril del iPad 6 con la
 * CPU frenada (4× ≈ iPad 6) y ver qué cuesta cada una. Mismo documento que
 * pinta la app (`utils/songDocumentBundle.ts`), con lo que le manda la
 * pantalla al cargar (el estilo otra vez y `loaded`).
 *
 *   node scripts/lab/rendimiento.js                        # Navidad, iPad 6 horizontal
 *   node scripts/lab/rendimiento.js --dev ipad6-v          # otro aparato (ipad6-h|ipad6-v|iphone)
 *   node scripts/lab/rendimiento.js --scene directo        # con la barra del directo
 *   node scripts/lab/rendimiento.js --songs "noche|alabo"  # unas canciones (todas las categorías)
 *   node scripts/lab/rendimiento.js --throttle 1           # sin frenar
 *   node scripts/lab/rendimiento.js --bundle vieja.js      # otra hoja (la de antes de un cambio)
 *   node scripts/lab/rendimiento.js --json lab-out/r.json  # cada medida
 *
 * Por canción: lo que tarda Node en componer el HTML, cuándo avisa la hoja
 * de `sheet-ready` (desde que empieza a cargar), cuántas maquetaciones
 * enteras (`refit`) y pasadas de cortes (`relayout`) hace, y cuánto bloquean.
 * Lo que se mide es el tiempo, no la calidad: que la hoja elige lo mismo lo
 * mira `scripts/lab/atril.js`. Cómo leerlo: `docs/desarrollo/LABORATORIO.md`.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..', '..');
const OUT = path.join(root, 'lab-out');
const argv = process.argv.slice(2);
const get = (k, d) => {
  const i = argv.indexOf('--' + k);
  return i >= 0 ? argv[i + 1] : d;
};
const THR = Number(get('throttle', '4'));
const DEV = get('dev', 'ipad6-h');
const SCENE = get('scene', 'atril');
const LIMIT = Number(get('limit', '999'));
const songsRe = get('songs') ? new RegExp(get('songs'), 'i') : null;
const jsonOut = get('json');
const sendLoaded = !argv.includes('--no-loaded');

function loadSheet(bundle) {
  fs.mkdirSync(path.join(OUT, '.cache'), { recursive: true });
  const file = bundle
    ? path.resolve(bundle)
    : path.join(OUT, '.cache', 'mcm-sheet.js');
  if (!bundle) {
    execFileSync(
      process.execPath,
      [path.join(root, 'scripts/build-sheet-bundle.js'), '--out', file],
      { stdio: 'ignore' },
    );
  }
  vm.runInThisContext(fs.readFileSync(file, 'utf8'));
  return globalThis.MCMSheet;
}
const Sheet = loadSheet(get('bundle'));
const { chromium } = require('playwright');

const IOS = 'Inter, -apple-system, system-ui, sans-serif';
const DEVICES = {
  'ipad6-h': { w: 1024, h: 768, top: 20, bottom: 0 },
  'ipad6-v': { w: 768, h: 1024, top: 20, bottom: 0 },
  iphone: { w: 390, h: 844, top: 47, bottom: 34 },
};
const d = DEVICES[DEV];
if (!d) throw new Error(`Aparato desconocido: ${DEV}`);
// Como el Atril: cabecera de 44 y barra de abajo (más la del directo).
const BAR = 44 + 16 * 2;
const viewH = d.h - (d.top + 44);
const opts = {
  flow: d.w >= 720 && viewH >= 560,
  topPadding: 16,
  bottomPadding:
    BAR + Math.max(d.bottom, 8) + 8 + (SCENE === 'directo' ? 72 : 0),
  fontSize: 1.25,
  fontFamily: IOS,
};

const seed = JSON.parse(
  fs.readFileSync(path.join(root, 'assets/cantoral/semilla.json'), 'utf8'),
);
let songs = [];
for (const [cat, v] of Object.entries(seed.songs.data)) {
  if (!v || !Array.isArray(v.songs)) continue;
  for (const s of v.songs) {
    if (!s || !s.content) continue;
    const id = `${cat}/${s.filename}`;
    const wanted = songsRe
      ? songsRe.test(id) || songsRe.test(s.title || '')
      : cat === 'navidad';
    if (wanted) songs.push({ id, ...s });
  }
}
songs = songs.slice(0, LIMIT);

// Cuenta y cronometra funciones de la hoja (el script va en el HTML como
// texto, sin minificar).
function wrap(html, name, params) {
  const decl = `function ${name}(${params}) {`;
  if (!html.includes(decl)) return html;
  const w =
    `function ${name}(${params}){var __t=performance.now();` +
    `try{return __lab_${name}(${params});}finally{var L=window.__labF||(window.__labF={});` +
    `var e=L['${name}']||(L['${name}']={n:0,ms:0});e.n++;e.ms+=performance.now()-__t;}}\n  ` +
    `function __lab_${name}(${params}) {`;
  return html.replace(decl, w);
}
function instrument(html) {
  html = wrap(html, 'relayout', 'root');
  html = wrap(html, 'refit', '');
  html = wrap(html, 'paginate', 'sheet');
  html = wrap(html, 'tryColumns', 'sheet, limitH, viewW, pref');
  html = wrap(html, 'keepWhole', 'sheet, lay, pageH');
  return html;
}

const styleState = {
  fontSize: opts.fontSize,
  fontFamily: opts.fontFamily,
  isDark: false,
  sheetTheme: null,
  chordsVisible: true,
  arrangementsVisible: true,
  compact: false,
  verseNumbers: true,
  chorusStyle: 'negrita',
  chorusLabel: true,
  airy: false,
  paged: false,
  songMap: false,
  columns: 0,
  flow: opts.flow,
  topPadding: opts.topPadding,
  bottomPadding: opts.bottomPadding,
};

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: d.w, height: viewH },
    deviceScaleFactor: 1,
    hasTouch: true,
  });
  await ctx.addInitScript(() => {
    window.__lab = [];
    window.__labLong = [];
    try {
      new PerformanceObserver((l) => {
        for (const e of l.getEntries())
          window.__labLong.push({ s: e.startTime, d: e.duration });
      }).observe({ type: 'longtask', buffered: true });
    } catch {}
    window.ReactNativeWebView = {
      postMessage: (m) => {
        try {
          const o = JSON.parse(m);
          o.t = performance.now();
          window.__lab.push(o);
        } catch {}
      },
    };
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THR });
  let current = '';
  await page.route('https://lab.cantoral/**', (route) =>
    route.fulfill({ contentType: 'text/html; charset=utf-8', body: current }),
  );
  const render = (s) =>
    Sheet.render(s.content, {
      ...opts,
      title: s.title,
      author: s.author,
      key: s.key,
      capo: s.capo,
    });
  // Calentar el motor: la primera carga paga compilar todo.
  current = instrument(render(songs[0]).html);
  await page.goto('https://lab.cantoral/calentar', { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const rows = [];
  let n = 0;
  for (const s of songs) {
    const t0 = process.hrtime.bigint();
    const { html } = render(s);
    const composeMs = Number(process.hrtime.bigint() - t0) / 1e6;
    current = instrument(html);
    await page.goto(`https://lab.cantoral/${++n}`, { waitUntil: 'load' });
    // Como `onLoadEnd` de SongDisplay: el estilo otra vez y, detrás de lo
    // demás (directo, apuntes), `loaded`.
    await page.evaluate(
      ([st, loaded]) => {
        setTimeout(() => {
          if (window.__SONG_BRIDGE__) window.__SONG_BRIDGE__.apply(st);
          if (loaded)
            setTimeout(
              () => window.__SONG_BRIDGE__.apply({ loaded: true }),
              16,
            );
        }, 30);
      },
      [styleState, sendLoaded],
    );
    try {
      await page.waitForFunction(
        () => window.__lab.some((x) => x.type === 'sheet-ready'),
        null,
        { timeout: 6000 },
      );
    } catch {}
    await page.waitForTimeout(400);
    const m = await page.evaluate(() => {
      const ready = window.__lab.find((x) => x.type === 'sheet-ready');
      const pages = window.__lab.filter((x) => x.type === 'sheet-pages').pop();
      return {
        ready: ready ? Math.round(ready.t) : null,
        pages: pages ? pages.count : 1,
        paged: document.body.classList.contains('paged'),
        cols: document.body.classList.contains('cols'),
        f: window.__labF || {},
        long: Math.round(window.__labLong.reduce((a, e) => a + e.d, 0)),
      };
    });
    rows.push({
      id: s.id,
      title: s.title,
      kb: Math.round(html.length / 1024),
      composeMs: Math.round(composeMs * 10) / 10,
      ...m,
    });
  }
  await browser.close();

  const fmt = (f, k) => (f[k] ? `${f[k].n}×/${Math.round(f[k].ms)}ms` : '-');
  console.log(
    `${DEV} · ${SCENE} · CPU ${THR}× · ${rows.length} canciones · flow=${opts.flow} · loaded=${sendLoaded}`,
  );
  console.log(
    'canción'.padEnd(34) +
      ' KB  node  ready modo  refit       relayout     tryColumns  paginate    largas',
  );
  for (const r of rows) {
    console.log(
      (r.title || r.id).slice(0, 32).padEnd(34) +
        String(r.kb).padStart(3) +
        String(r.composeMs).padStart(6) +
        String(r.ready).padStart(7) +
        (r.paged ? ` P${r.pages}` : r.cols ? ' cols' : ' 1col').padEnd(6) +
        fmt(r.f, 'refit').padEnd(12) +
        fmt(r.f, 'relayout').padEnd(13) +
        fmt(r.f, 'tryColumns').padEnd(12) +
        fmt(r.f, 'paginate').padEnd(12) +
        r.long,
    );
  }
  const avg = (k) =>
    Math.round(rows.reduce((a, r) => a + (r[k] || 0), 0) / rows.length);
  const avgF = (k, p) =>
    Math.round(
      rows.reduce((a, r) => a + ((r.f[k] && r.f[k][p]) || 0), 0) / rows.length,
    );
  console.log(
    `MEDIA: ready ${avg('ready')} ms · refit ${avgF('refit', 'n')}×/${avgF('refit', 'ms')} ms · ` +
      `relayout ${avgF('relayout', 'n')}×/${avgF('relayout', 'ms')} ms · ` +
      `tryColumns ${avgF('tryColumns', 'ms')} ms · paginate ${avgF('paginate', 'ms')} ms · largas ${avg('long')} ms`,
  );
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(rows, null, 1));
})();

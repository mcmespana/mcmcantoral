#!/usr/bin/env node
/**
 * Laboratorio del atril: TODAS las canciones del cantoral, en varios
 * aparatos, con el MISMO documento que pinta la app (`utils/songDocument*.ts`
 * vía `utils/songDocumentBundle.ts`) y su script de páginas y columnas. Mide
 * cada una y saca un resumen corto; las capturas, solo de lo raro.
 *
 *   node scripts/lab/atril.js                                     # todo, resumen
 *   node scripts/lab/atril.js --devices ipad6-h,ipad6-v           # unos aparatos
 *   node scripts/lab/atril.js --scenes atril,completa             # unas pantallas
 *   node scripts/lab/atril.js --songs "noche|alabo"               # unas canciones
 *   node scripts/lab/atril.js --villancicos                       # solo Navidad (el 19/12)
 *   node scripts/lab/atril.js --shots 8                           # + hoja de contactos
 *   node scripts/lab/atril.js --compare lab-out/antes.json        # qué ha mejorado
 *   node scripts/lab/atril.js --bundle hoja-vieja.js --out antes  # medir otra hoja
 *   node scripts/lab/atril.js --browser webkit                    # el motor del iPad
 *
 * Deja en `lab-out/` (no se sube): `atril.json` (cada medida), `atril.md`
 * (resumen y lo marcado) y, con `--shots`, una imagen por aparato con las
 * páginas de las peores. Cómo leerlo: `docs/desarrollo/LABORATORIO.md`.
 *
 * Necesita Playwright con Chromium (`npx playwright install chromium`) o
 * WebKit (`--browser webkit`, el motor del iPad).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..', '..');
const OUT = path.join(root, 'lab-out');

// ── Aparatos: puntos CSS y márgenes seguros (arriba / abajo) ──
// La letra del sistema no está en Linux: Inter se parece a la de iOS y
// Liberation Sans (más ancha que Roboto) deja Android del lado pesimista.
const IOS = 'Inter, -apple-system, system-ui, sans-serif';
const ANDROID = "Roboto, 'Liberation Sans', Arial, sans-serif";
const DEVICES = {
  'ipad6-h': {
    w: 1024,
    h: 768,
    top: 20,
    bottom: 0,
    touch: true,
    font: IOS,
    label: 'iPad 6/7 horizontal',
  },
  'ipad6-v': {
    w: 768,
    h: 1024,
    top: 20,
    bottom: 0,
    touch: true,
    font: IOS,
    label: 'iPad 6/7 vertical',
  },
  'ipad11-h': {
    w: 1180,
    h: 820,
    top: 24,
    bottom: 20,
    touch: true,
    font: IOS,
    label: 'iPad 10/Air 11″ horizontal',
  },
  'ipad13-h': {
    w: 1366,
    h: 1024,
    top: 24,
    bottom: 20,
    touch: true,
    font: IOS,
    label: 'iPad Pro 13″ horizontal',
  },
  iphone: {
    w: 390,
    h: 844,
    top: 47,
    bottom: 34,
    touch: true,
    font: IOS,
    label: 'iPhone 13–16',
  },
  'iphone-se': {
    w: 375,
    h: 667,
    top: 20,
    bottom: 0,
    touch: true,
    font: IOS,
    label: 'iPhone SE',
  },
  android: {
    w: 412,
    h: 915,
    top: 24,
    bottom: 16,
    touch: true,
    font: ANDROID,
    label: 'Android grande',
  },
  web: {
    w: 1440,
    h: 900,
    top: 0,
    bottom: 0,
    touch: false,
    font: IOS,
    label: 'Web en portátil',
  },
};

// ── Pantallas: lo que pone la app (`screens/SongDetailScreen.tsx`,
//    `screens/SongFullscreenScreen.tsx`, `hooks/useSongProcessor.ts`) ──
const BAR = 44 + 16 * 2; // BOTTOM_BAR_SPACE
const SCENES = {
  // El detalle: la cabecera encima (la hoja empieza debajo) y la barra de
  // abajo flotando; en pantallas anchas y altas, páginas solas si no cabe.
  atril: (d) => ({
    viewH: d.h - (d.top + 44),
    opts: {
      flow: d.w >= 720 && d.h - (d.top + 44) >= 560,
      topPadding: 16,
      bottomPadding: BAR + Math.max(d.bottom, 8) + 8,
      fontSize: 1.25,
    },
  }),
  // Igual, en directo: la fila del directo flota encima de la barra.
  directo: (d) => {
    const s = SCENES.atril(d);
    return {
      ...s,
      opts: { ...s.opts, bottomPadding: s.opts.bottomPadding + 72 },
    };
  },
  // Pantalla completa: letra ×1,6 y con scroll (lo de siempre)…
  completa: (d) => ({
    viewH: d.h,
    opts: {
      fullscreen: true,
      topPadding: Math.max(d.top, 16) + 56,
      bottomPadding: Math.max(d.bottom, 16) + 96,
      fontSize: 1.25 * 1.6,
    },
  }),
  // …o en páginas, con el ajuste «Pantalla completa en páginas» (el pedal).
  'completa-pag': (d) => {
    const s = SCENES.completa(d);
    return { ...s, opts: { ...s.opts, paged: true } };
  },
};

// ── Qué se marca (y cuánto pesa al ordenar lo peor) ──
const FLAGS = {
  partida: {
    w: 5,
    text: 'una estrofa que cabe en una columna empieza en una página y acaba en la siguiente',
  },
  partitura: { w: 5, text: 'una partitura partida entre columnas' },
  plegado: {
    w: 5,
    text: 'un estribillo plegado en una página donde no se lee entero',
  },
  suelto: {
    w: 4,
    text: 'un arreglo suelto («| Solo: violín») en otra columna que lo que anuncia',
  },
  'se sale': { w: 4, text: 'una línea más ancha que su columna' },
  vacía: { w: 3, text: 'la última página casi vacía (< 25 %)' },
  pequeña: { w: 2, text: 'letra encogida por debajo del 86 %' },
  muchas: { w: 2, text: '4 páginas o más' },
  media: { w: 1, text: 'cabe en una página y deja media pantalla vacía' },
};

function args() {
  const a = process.argv.slice(2);
  const get = (k) => {
    const i = a.indexOf(`--${k}`);
    return i >= 0 ? a[i + 1] : undefined;
  };
  const list = (v, all) => (v ? v.split(',').map((x) => x.trim()) : all);
  return {
    devices: list(get('devices'), Object.keys(DEVICES)),
    scenes: list(get('scenes'), [
      'atril',
      'directo',
      'completa',
      'completa-pag',
    ]),
    // Los villancicos: la categoría de Navidad (ahí están todas las de los
    // packs del evento).
    songs: a.includes('--villancicos')
      ? /^navidad\//
      : get('songs')
        ? new RegExp(get('songs'), 'i')
        : null,
    shots: Number(get('shots') || 0),
    compare: get('compare'),
    bundle: get('bundle'),
    browser: get('browser') || 'chromium',
    out: get('out') || 'atril',
    jobs: Number(get('jobs') || 4),
  };
}

function loadSongs(filter) {
  const seed = JSON.parse(
    fs.readFileSync(path.join(root, 'assets/cantoral/semilla.json'), 'utf8'),
  );
  const out = [];
  for (const [cat, v] of Object.entries(seed.songs.data)) {
    if (!v || !Array.isArray(v.songs)) continue;
    for (const s of v.songs) {
      if (!s || !s.content) continue;
      const id = `${cat}/${s.filename}`;
      if (filter && !filter.test(id) && !filter.test(s.title || '')) continue;
      out.push({
        id,
        title: s.title,
        content: s.content,
        key: s.key,
        capo: s.capo,
        author: s.author,
      });
    }
  }
  return out;
}

function loadSheet(bundle) {
  fs.mkdirSync(path.join(OUT, '.cache'), { recursive: true });
  // `--bundle otro.js`: una hoja ya construida (la de antes de un cambio,
  // p. ej.) para medirla igual y comparar con `--compare`.
  const file = bundle
    ? path.resolve(bundle)
    : path.join(OUT, '.cache', 'mcm-sheet.js');
  if (!bundle) {
    execFileSync(
      process.execPath,
      [path.join(root, 'scripts/build-sheet-bundle.js'), '--out', file],
      {
        stdio: 'ignore',
      },
    );
  }
  vm.runInThisContext(fs.readFileSync(file, 'utf8'));
  return globalThis.MCMSheet;
}

// Lo que se mide dentro de la hoja ya maquetada (en el navegador).
function measure() {
  const body = document.body;
  const sheet = document.querySelector('.sheet');
  if (!sheet) return { error: 'sin hoja' };
  const msgs = window.__lab || [];
  const pagesMsg = msgs.filter((m) => m.type === 'sheet-pages').pop();
  const paged = body.classList.contains('paged');
  const cur = parseFloat(getComputedStyle(sheet).fontSize);
  const inline = sheet.style.fontSize;
  sheet.style.fontSize = '';
  const base = parseFloat(getComputedStyle(sheet).fontSize);
  sheet.style.fontSize = inline;
  const scale = Math.round((cur / base) * 100) / 100;
  const els = [
    ...sheet.querySelectorAll('.ln, .cm, .lbl, .abc, summary, .arrangement'),
  ].filter((e) => e.getClientRects().length > 0);
  const sr = sheet.getBoundingClientRect();
  const out = {
    mode: paged ? 'páginas' : 'scroll',
    scale,
    pages: 1,
    k: 1,
    flags: [],
  };
  let overflow = 0;
  for (const ln of sheet.querySelectorAll('.ln')) {
    if (ln.scrollWidth > ln.clientWidth + 2) {
      overflow++;
      ln.setAttribute('data-lab', 'sale');
    }
  }
  if (!paged) {
    const h = window.innerHeight;
    out.screens =
      Math.round((sheet.getBoundingClientRect().bottom / h) * 10) / 10;
    if (overflow) out.flags.push('se sale');
    out.overflow = overflow;
    return out;
  }
  const colW = parseFloat(sheet.style.columnWidth) || sr.width;
  const gap = parseFloat(sheet.style.columnGap) || 0;
  const pager = document.querySelector('.pager');
  const width = pager ? pager.clientWidth : sr.width;
  const k = Math.max(1, Math.round((width + gap) / (colW + gap)));
  const pages = pagesMsg ? pagesMsg.count : 1;
  const pageH = parseFloat(sheet.style.height) || sr.height;
  const colOf = (r) => Math.floor((r.left - sr.left + 4) / (colW + gap));
  const used = {};
  for (const e of els) {
    for (const r of e.getClientRects()) {
      const c = colOf(r);
      used[c] = Math.max(used[c] || 0, r.bottom - sr.top);
    }
  }
  // Una estrofa en dos columnas de la MISMA página es lo buscado (nada de
  // media columna vacía); pasar de página a media estrofa, solo si no cabe.
  let splitPages = 0;
  let splitCols = 0;
  let longSecs = 0;
  for (const sec of sheet.querySelectorAll('section.sec')) {
    const span = {};
    for (const e of sec.querySelectorAll('.ln, .cm, .lbl, .abc, summary')) {
      for (const r of e.getClientRects()) {
        if (!r.height) continue;
        const c = colOf(r);
        const sp = span[c] || (span[c] = [r.top, r.bottom]);
        sp[0] = Math.min(sp[0], r.top);
        sp[1] = Math.max(sp[1], r.bottom);
      }
    }
    const cols = Object.keys(span).map(Number);
    if (cols.length < 2) continue;
    const height = cols.reduce((h, c) => h + span[c][1] - span[c][0], 0);
    if (new Set(cols.map((c) => Math.floor(c / k))).size < 2) splitCols++;
    else if (height <= pageH * 0.95) {
      splitPages++;
      sec.setAttribute('data-lab', 'partida');
    } else longSecs++;
  }
  // Un arreglo suelto (sección de solo arreglos) anuncia la sección de
  // detrás: tiene que estar en su misma columna. No se mira la clase \`cue\`
  // para poder medir también hojas de antes de que existiera.
  let orphanCues = 0;
  const lineSel = '.ln, .cm, .lbl, .abc, summary, .arrangement';
  const visible = (root) =>
    [...root.querySelectorAll(lineSel)].filter(
      (e) => e.getClientRects().length > 0,
    );
  const shownSecs = [...sheet.querySelectorAll('section.sec')].filter(
    (x) => x.getClientRects().length > 0,
  );
  shownSecs.forEach((sec, i) => {
    const lines = visible(sec);
    const next = shownSecs[i + 1];
    if (!next || !lines.length) return;
    if (lines.some((e) => !e.classList.contains('arrangement'))) return;
    const a = [...lines[lines.length - 1].getClientRects()].pop();
    const b = visible(next)[0]?.getClientRects()[0];
    if (a && b && colOf(a) !== colOf(b)) {
      orphanCues++;
      sec.setAttribute('data-lab', 'suelto');
    }
  });
  let abcSplit = 0;
  for (const a of sheet.querySelectorAll('.abc')) {
    const cols = new Set([...a.getClientRects()].map(colOf));
    if (cols.size > 1) {
      abcSplit++;
      a.setAttribute('data-lab', 'partitura');
    }
  }
  // Un estribillo plegado solo se lee si en esa misma página está entero
  // (usuario, 14/12/2026). Con \`data-of\` se sabe de cuál es cada plegado;
  // en una hoja de antes, vale cualquier estribillo entero.
  let foldedAlone = 0;
  const hasOf = !!sheet.querySelector('[data-of]');
  const pageOfLine = (el) => {
    const r = el && [...el.getClientRects()].find((x) => x.height);
    return r ? Math.floor(colOf(r) / k) : -1;
  };
  const fullOn = new Map();
  const folded = [];
  for (const sec of shownSecs) {
    if (!sec.classList.contains('chorus')) continue;
    const key = hasOf ? sec.getAttribute('data-of') || sec.dataset.i : '*';
    const fold = sec.querySelector(':scope > details.rep-fold');
    if (fold && fold.getClientRects().length > 0 && !fold.open) {
      folded.push({
        sec,
        key,
        page: pageOfLine(fold.querySelector('summary')),
      });
      continue;
    }
    const p = pageOfLine(visible(sec)[0]);
    if (!fullOn.has(key)) fullOn.set(key, new Set());
    fullOn.get(key).add(p);
  }
  for (const f of folded) {
    if (fullOn.get(f.key)?.has(f.page)) continue;
    foldedAlone++;
    f.sec.setAttribute('data-lab', 'plegado');
  }
  const lastCols = [];
  for (let c = (pages - 1) * k; c < pages * k; c++) lastCols.push(used[c] || 0);
  const lastFill =
    lastCols.reduce((s, x) => s + Math.min(x, pageH), 0) / (k * pageH);
  const emptyCols = lastCols.filter((x) => x < pageH * 0.08).length;
  Object.assign(out, {
    pages,
    k,
    usedCols: Math.max(-1, ...Object.keys(used).map(Number)) + 1,
    lastFill: Math.round(lastFill * 100) / 100,
    emptyCols,
    splitPages,
    splitCols,
    longSecs,
    abcSplit,
    orphanCues,
    foldedAlone,
    overflow,
  });
  if (splitPages) out.flags.push('partida');
  if (orphanCues) out.flags.push('suelto');
  if (abcSplit) out.flags.push('partitura');
  if (foldedAlone) out.flags.push('plegado');
  if (overflow) out.flags.push('se sale');
  if (pages >= 2 && lastFill < 0.25) out.flags.push('vacía');
  if (scale < 0.86) out.flags.push('pequeña');
  if (pages >= 4) out.flags.push('muchas');
  if (pages === 1 && k > 1 && emptyCols > 0) out.flags.push('media');
  return out;
}

/**
 * Abre `html` en una ventana NUEVA (navegando, no con `setContent`, que
 * reutiliza la ventana: los avisos de la canción anterior seguían ahí y se
 * medía antes de tiempo) y espera a que la hoja diga que está lista.
 */
async function openSheet(page, html) {
  page.__labHtml = html;
  if (!page.__labRouted) {
    page.__labRouted = true;
    await page.route('https://lab.atril/**', (route) =>
      route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: page.__labHtml,
      }),
    );
  }
  page.__labN = (page.__labN || 0) + 1;
  await page.goto(`https://lab.atril/${page.__labN}`, { waitUntil: 'load' });
  await page.waitForFunction(
    () => window.__lab.some((x) => x.type === 'sheet-ready'),
    null,
    {
      timeout: 4000,
    },
  );
}

async function run() {
  const a = args();
  // WebKit es el motor del iPad: si está instalado (en un Mac,
  // `npx playwright install webkit`), `--browser webkit` es lo más fiel.
  let engine;
  try {
    engine = require('playwright')[a.browser];
  } catch {
    process.stderr.write(
      'Falta Playwright: npm i -D playwright && npx playwright install chromium\n',
    );
    process.exit(1);
  }
  if (!engine) {
    process.stderr.write(
      `Navegador desconocido: ${a.browser} (chromium o webkit)\n`,
    );
    process.exit(1);
  }
  const songs = loadSongs(a.songs);
  const sheet = loadSheet(a.bundle);
  const browser = await engine.launch();
  const rows = [];
  const combos = [];
  for (const dev of a.devices)
    for (const scene of a.scenes) combos.push({ dev, scene });
  const t0 = Date.now();

  async function runCombo({ dev, scene }) {
    const d = DEVICES[dev];
    const s = SCENES[scene](d);
    const ctx = await browser.newContext({
      viewport: { width: d.w, height: s.viewH },
      deviceScaleFactor: 1,
      hasTouch: d.touch,
      isMobile: d.touch && d.w < 600,
    });
    await ctx.addInitScript(() => {
      window.__lab = [];
      window.ReactNativeWebView = {
        postMessage: (m) => {
          try {
            window.__lab.push(JSON.parse(m));
          } catch {
            /* no es nuestro */
          }
        },
      };
    });
    const page = await ctx.newPage();
    for (const song of songs) {
      const { html } = sheet.render(song.content, {
        ...s.opts,
        fontFamily: d.font,
        title: song.title,
        author: song.author,
        key: song.key,
        capo: song.capo,
      });
      let m;
      try {
        await openSheet(page, html);
        m = await page.evaluate(measure);
      } catch (e) {
        m = { error: String(e.message || e).slice(0, 80), flags: [] };
      }
      rows.push({ song: song.id, title: song.title, dev, scene, ...m });
    }
    await ctx.close();
  }

  const queue = [...combos];
  await Promise.all(
    Array.from({ length: Math.min(a.jobs, queue.length) }, async () => {
      while (queue.length) await runCombo(queue.shift());
    }),
  );

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `${a.out}.json`), JSON.stringify(rows));
  const md = report(rows, a, songs.length, Date.now() - t0);
  fs.writeFileSync(path.join(OUT, `${a.out}.md`), md.full);
  process.stdout.write(md.short + '\n');
  if (a.shots > 0) await contactSheets(browser, sheet, rows, a.shots);
  await browser.close();
}

const score = (r) =>
  (r.flags || []).reduce((s, f) => s + (FLAGS[f] ? FLAGS[f].w : 0), 0);

function report(rows, a, nSongs, ms) {
  const lines = [];
  const short = [];
  const head = `Laboratorio del atril · ${nSongs} canciones · ${Math.round(ms / 1000)} s`;
  lines.push(`# ${head}`, '');
  short.push(head);
  let prev = null;
  if (a.compare && fs.existsSync(a.compare)) {
    prev = new Map(
      JSON.parse(fs.readFileSync(a.compare, 'utf8')).map((r) => [
        `${r.dev}|${r.scene}|${r.song}`,
        r,
      ]),
    );
  }
  for (const dev of a.devices) {
    for (const scene of a.scenes) {
      const rs = rows.filter((r) => r.dev === dev && r.scene === scene);
      if (!rs.length) continue;
      const paged = rs.filter((r) => r.mode === 'páginas');
      const by = {};
      for (const r of rs)
        for (const f of r.flags || []) by[f] = (by[f] || 0) + 1;
      const pagesHist = [1, 2, 3, 4].map((n) =>
        n < 4
          ? paged.filter((r) => r.pages === n).length
          : paged.filter((r) => r.pages >= 4).length,
      );
      const errors = rs.filter((r) => r.error).length;
      const flagsTxt = Object.entries(by)
        .sort((x, y) => y[1] - x[1])
        .map(([f, n]) => `${f} ${n}`)
        .join(' · ');
      const pagesTxt = paged.length
        ? `páginas 1/2/3/4+: ${pagesHist.join('/')}`
        : 'con scroll';
      let delta = '';
      if (prev) {
        let better = 0;
        let worse = 0;
        for (const r of rs) {
          const p = prev.get(`${r.dev}|${r.scene}|${r.song}`);
          if (!p) continue;
          const d = score(r) - score(p);
          if (d < 0) better++;
          if (d > 0) worse++;
        }
        delta = ` · frente a antes: ${better} mejor, ${worse} peor`;
      }
      const line = `${DEVICES[dev].label} · ${scene}: ${pagesTxt} · ${flagsTxt || 'nada marcado'}${errors ? ` · ${errors} errores` : ''}${delta}`;
      short.push(`- ${line}`);
      lines.push(`## ${DEVICES[dev].label} · ${scene}`, '', line, '');
      const worst = rs
        .filter((r) => score(r) > 0)
        .sort((x, y) => score(y) - score(x))
        .slice(0, 15);
      if (worst.length) {
        lines.push(
          '| canción | páginas | letra | marcas |',
          '| --- | --- | --- | --- |',
        );
        for (const r of worst) {
          lines.push(
            `| ${r.title || r.song} | ${r.pages}${r.lastFill !== undefined ? ` (última ${Math.round(r.lastFill * 100)} %)` : ''} | ${Math.round(r.scale * 100)} % | ${r.flags.join(', ')} |`,
          );
        }
        lines.push('');
      }
    }
  }
  lines.push('## Qué es cada marca', '');
  for (const [f, v] of Object.entries(FLAGS))
    lines.push(`- **${f}**: ${v.text}.`);
  short.push(`Detalle: lab-out/${a.out}.md · datos: lab-out/${a.out}.json`);
  return { full: lines.join('\n') + '\n', short: short.join('\n') };
}

const SHOT_CSS = `
  *, *::before, *::after { transition: none !important; animation: none !important; }
  body.veil { opacity: 1 !important; }
  [data-lab] { outline: 3px solid #e5484d !important; outline-offset: -1px; }
`;

/** Una imagen por aparato y pantalla: las páginas de las `n` peores. */
async function contactSheets(browser, sheet, rows, n) {
  const songs = new Map(loadSongs(null).map((s) => [s.id, s]));
  const groups = {};
  for (const r of rows) (groups[`${r.dev}|${r.scene}`] ||= []).push(r);
  for (const [key, rs] of Object.entries(groups)) {
    const worst = rs
      .filter((r) => score(r) > 0)
      .sort((x, y) => score(y) - score(x))
      .slice(0, n);
    if (!worst.length) continue;
    const [dev, scene] = key.split('|');
    const d = DEVICES[dev];
    const s = SCENES[scene](d);
    const ctx = await browser.newContext({
      viewport: { width: d.w, height: s.viewH },
      deviceScaleFactor: 1,
      hasTouch: d.touch,
    });
    await ctx.addInitScript(() => {
      window.__lab = [];
      window.ReactNativeWebView = {
        postMessage: (m) => window.__lab.push(JSON.parse(m)),
      };
    });
    const page = await ctx.newPage();
    const tiles = [];
    for (const r of worst) {
      const song = songs.get(r.song);
      const { html } = sheet.render(song.content, {
        ...s.opts,
        fontFamily: d.font,
        title: song.title,
        author: song.author,
        key: song.key,
        capo: song.capo,
      });
      await openSheet(page, html).catch(() => {});
      // Sin el barrido de pasar página (si no, la foto sale a medio camino)
      // y con lo marcado recuadrado en rojo.
      await page.addStyleTag({ content: SHOT_CSS });
      await page.evaluate(measure);
      const count = Math.min(r.pages || 1, 4);
      for (let p = 0; p < count; p++) {
        if (p > 0) await page.evaluate(() => window.__SONG_LAYOUT__.page(1));
        const buf = await page.screenshot({ type: 'jpeg', quality: 55 });
        tiles.push({
          img: buf.toString('base64'),
          cap: `${r.title} · ${p + 1}/${r.pages} · ${r.flags.join(', ')}`,
        });
      }
    }
    await ctx.close();
    const tw = d.w > 900 ? 360 : 200;
    const htmlSheet = `<body style="margin:0;padding:8px;background:#222;font:12px sans-serif;color:#eee;display:flex;flex-wrap:wrap;gap:8px">${tiles
      .map(
        (t) =>
          `<figure style="margin:0;width:${tw}px"><img style="width:100%;display:block;border:1px solid #555" src="data:image/jpeg;base64,${t.img}"><figcaption>${t.cap.replace(/</g, '&lt;')}</figcaption></figure>`,
      )
      .join('')}</body>`;
    const cctx = await browser.newContext({
      viewport: { width: 1500, height: 800 },
    });
    const cp = await cctx.newPage();
    await cp.setContent(htmlSheet);
    const file = path.join(OUT, `${dev}-${scene}.jpg`);
    await cp.screenshot({
      path: file,
      fullPage: true,
      type: 'jpeg',
      quality: 70,
    });
    await cctx.close();
    process.stdout.write(`Contactos: ${path.relative(root, file)}\n`);
  }
}

run().catch((e) => {
  process.stderr.write(`${e.stack || e}\n`);
  process.exit(1);
});

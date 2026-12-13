/**
 * CSV del material de un montaje: importar (con columnas en cualquier orden
 * y separador «,» o «;») y exportar. Sale de `model.ts` para que no pase de
 * las 1000 líneas.
 */
import {
  CATEGORY_IDS,
  categoryLabel,
  fold,
  nextOrder,
  putItem,
  removeItem,
  type CategoryId,
  type Change,
  type MaterialItem,
  type Montaje,
} from './model';

export interface CsvMaterialRow {
  site: string;
  cat: CategoryId;
  name: string;
  units: number;
  note?: string;
}

const CAT_WORDS: [CategoryId, RegExp][] = [
  ['cables', /cabl|manguera|alargador|regleta|xlr|jack|hdmi|ladron/],
  ['audio', /audio|sonido|micro|altavoz|monitor|mezcl|inalambr|\b(di|pa)\b/],
  ['video', /video|proyector|pantalla|camara|\btv\b|televis/],
  ['luces', /\bluz|luces|foco|ilumin|\bled|\bpar\b/],
  ['escenario', /escenario|tarima|atril|silla|mesa|\bpie|soporte|telon/],
  ['instrumentos', /instrument|guitarra|teclado|piano|bateria|\bbajo|percus/],
];

/** La categoría de un texto libre («Sonido» → audio, «Cables XLR» → cables). */
export function categoryFromText(text?: string): CategoryId {
  const f = fold(text ?? '');
  if (!f) return 'otros';
  if (CATEGORY_IDS.has(f)) return f as CategoryId;
  for (const [id, re] of CAT_WORDS) if (re.test(f)) return id;
  return 'otros';
}

/** Celdas de un CSV (comillas, comillas dobles y saltos de línea dentro). */
function csvCells(text: string, sep: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const HEADERS: Record<keyof CsvMaterialRow, RegExp> = {
  site: /^(sitio|lugar|zona|ubicacion|donde|sala)$/,
  cat: /^(categoria|tipo|cat|grupo)$/,
  name: /^(nombre|material|cosa|elemento|articulo|que)$/,
  units: /^(unidades|uds|ud|cantidad|cant|n|num|numero)$/,
  note: /^(nota|notas|observaciones|obs|comentario|comentarios)$/,
};

const DEFAULT_COLUMNS: (keyof CsvMaterialRow)[] = [
  'site',
  'cat',
  'name',
  'units',
  'note',
];

/**
 * Lee el CSV del material: sitio, categoría, nombre, unidades, nota (con o
 * sin cabecera, separado por comas, punto y coma o tabuladores). Las filas
 * sin nombre se saltan y se cuentan.
 */
export function parseMaterialCsv(text: string): {
  rows: CsvMaterialRow[];
  skipped: number;
} {
  const body = text.replace(/^﻿/, '');
  const firstLine = body.split(/\r?\n/).find((l) => l.trim()) ?? '';
  const sep = ['\t', ';', ',']
    .map((s) => ({ s, n: firstLine.split(s).length }))
    .sort((a, b) => b.n - a.n)[0].s;
  const cells = csvCells(body, sep).filter((r) => r.some((c) => c.trim()));
  if (!cells.length) return { rows: [], skipped: 0 };

  let columns = DEFAULT_COLUMNS;
  const head = cells[0].map((c) => fold(c));
  const known = head.map(
    (h) =>
      (Object.keys(HEADERS) as (keyof CsvMaterialRow)[]).find((k) =>
        HEADERS[k].test(h),
      ) ?? null,
  );
  let start = 0;
  if (known.filter(Boolean).length >= 2) {
    columns = known as (keyof CsvMaterialRow)[];
    start = 1;
  } else if (cells[0].length === 1) {
    // Una sola columna: es una lista de nombres.
    columns = ['name'];
  }

  const rows: CsvMaterialRow[] = [];
  let skipped = 0;
  for (const r of cells.slice(start)) {
    const get = (k: keyof CsvMaterialRow) => {
      const i = columns.indexOf(k);
      return i >= 0 ? (r[i] ?? '').trim() : '';
    };
    const name = get('name').slice(0, 120);
    if (!name) {
      skipped += 1;
      continue;
    }
    const units = parseInt(get('units'), 10);
    const note = get('note').slice(0, 500);
    rows.push({
      site: get('site').slice(0, 60) || 'Sin sitio',
      cat: categoryFromText(get('cat') || name),
      name,
      units: Number.isFinite(units) && units >= 1 ? units : 1,
      ...(note ? { note } : {}),
    });
  }
  return { rows, skipped };
}

const csvCell = (v: string | number | undefined) => {
  const s = String(v ?? '');
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** El material como CSV (el mismo formato que se importa). */
export function materialToCsv(m: Montaje): string {
  const lines = [
    'sitio,categoría,nombre,unidades,nota',
    ...m.items.map((it) =>
      [it.site, categoryLabel(it.cat), it.name, it.units, it.note]
        .map(csvCell)
        .join(','),
    ),
  ];
  return `${lines.join('\n')}\n`;
}

/**
 * Los cambios para meter unas filas del CSV: `add` suma a lo que hay (lo que
 * ya estaba —mismo sitio y nombre— se actualiza en vez de duplicarse);
 * `replace` quita antes todo el material (y sus marcas).
 */
export function importChanges(
  id: string,
  m: Montaje,
  rows: CsvMaterialRow[],
  mode: 'add' | 'replace',
  makeId: () => string,
): Change[] {
  const out: Change[] = [];
  const existing = new Map<string, MaterialItem>();
  if (mode === 'replace') {
    for (const it of m.items) out.push(...removeItem(id, it.id));
  } else {
    for (const it of m.items) {
      existing.set(`${fold(it.site)}|${fold(it.name)}`, it);
    }
  }
  let order = mode === 'replace' ? 1 : nextOrder(m.items);
  for (const r of rows) {
    const key = `${fold(r.site)}|${fold(r.name)}`;
    const prev = existing.get(key);
    const item: MaterialItem = prev
      ? { ...prev, units: r.units, cat: r.cat, note: r.note ?? prev.note }
      : {
          id: makeId(),
          name: r.name,
          units: r.units,
          site: r.site,
          cat: r.cat,
          ...(r.note ? { note: r.note } : {}),
          order: order++,
        };
    existing.set(key, item);
    out.push(putItem(id, item));
  }
  return out;
}

export interface LineaMaterial {
  name: string;
  units: number;
}

/**
 * Varias cosas escritas de golpe, una por línea, para darlas de alta con el
 * mismo sitio, categoría y origen (el material alquilado o prestado llega
 * así: una furgoneta de cosas de un mismo sitio). Cada línea es «nombre» o
 * «3 nombre» / «3x nombre» / «3 × nombre» (unidades delante). Las líneas
 * vacías se saltan; las unidades van de 1 a 999.
 */
export function parseLineasMaterial(text: string): LineaMaterial[] {
  const out: LineaMaterial[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/^[-•*]\s+/, '');
    if (!line) continue;
    const m = /^(\d{1,3})\s*(?:[x×*]\s*|\s)(\S.*)$/i.exec(line);
    if (m) {
      const units = Number(m[1]);
      if (units >= 1) {
        out.push({ name: m[2].trim().slice(0, 120), units });
        continue;
      }
    }
    out.push({ name: line.slice(0, 120), units: 1 });
  }
  return out;
}

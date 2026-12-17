/**
 * Importar un mapeo de direcciones desde lo que sale de Google Docs
 * (`14-mapeo-de-direcciones.md` §3):
 *
 * - **Markdown** («Archivo → Descargar → Markdown», o el enlace del
 *   documento: se pide `export?format=md`). Es el que mejor guarda las
 *   tablas, los títulos y las filas en blanco que separan los bloques.
 * - **Texto copiado** de una tabla de Docs o de Sheets (columnas con
 *   tabuladores).
 * - **CSV** (`;` o `,`) y **HTML** (`export?format=html`, o un .html).
 *
 * Cada tabla es una sección. Su cabecera dice qué es: con «Origen» y canales,
 * entradas (o salidas, si el título habla de salidas o envíos); si no, una
 * tabla suelta de la mesa (DCA, mute groups…). Las columnas que no se
 * conocen se guardan igual (`extra`): el formato puede cambiar un poco.
 *
 * Lógica PURA: `__tests__/mapeoImportar.test.ts`.
 */
import {
  claveFirebase,
  fold,
  type Canal,
  type CampoCanal,
  type Seccion,
} from './model';

export interface Borrador {
  secciones: Seccion[];
  canales: Canal[];
  /** Un título si el documento lo trae (`# Mapeo …`). */
  titulo?: string;
  /** Lo que no se ha podido leer (líneas sueltas, tablas sin cabecera). */
  avisos: string[];
}

interface Tabla {
  titulo?: string;
  filas: string[][];
}

// ─── Limpiar celdas ──────────────────────────────────────────────────────────

/** Quita los escapes y el formato de Markdown de una celda. */
export function limpiarCelda(raw: string): string {
  let s = raw
    .replace(/<br\s*\/?>/gi, ' ')
    // Dos párrafos en una celda («<p>a</p><p>b</p>») no se pegan.
    .replace(/<\/(p|div|li)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\\([\\`*_{}[\]()#+\-.!|~<>])/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/(^|\s)\*(\S.*?)\*(?=\s|$)/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
  // «-», «—», «–» solos: «no aplica».
  if (/^[-—–]+$/.test(s)) s = '';
  return s;
}

/** Un título limpio: sin almohadillas ni negritas, con la flecha de verdad. */
export function limpiarTitulo(raw: string): string {
  return limpiarCelda(raw.replace(/^#+\s*/, ''))
    .replace(/\s*(?:🡪|->|=>|⟶|➜|➔|→)\s*/gu, ' → ')
    .replace(/�/g, '→')
    .trim();
}

// ─── Trocear en tablas ───────────────────────────────────────────────────────

const esSeparadorMd = (celdas: string[]) =>
  celdas.length > 0 && celdas.every((c) => /^\s*:?-{2,}:?\s*$/.test(c));

function celdasMd(linea: string): string[] {
  let s = linea.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  // Partir por `|` que no vaya escapado.
  const out: string[] = [];
  let cur = '';
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] === '\\' && s[i + 1] === '|') {
      cur += '|';
      i += 1;
    } else if (s[i] === '|') {
      out.push(cur);
      cur = '';
    } else {
      cur += s[i];
    }
  }
  out.push(cur);
  return out;
}

function tablasMarkdown(texto: string): { tablas: Tabla[]; titulo?: string } {
  const lineas = texto.split('\n');
  const tablas: Tabla[] = [];
  let titulo: string | undefined;
  let ultimoTexto: string | undefined;
  let actual: Tabla | null = null;
  for (const linea of lineas) {
    const t = linea.trim();
    if (t.startsWith('|')) {
      const celdas = celdasMd(t);
      if (esSeparadorMd(celdas)) continue;
      if (!actual) {
        actual = { titulo: ultimoTexto, filas: [] };
        ultimoTexto = undefined;
        tablas.push(actual);
      }
      actual.filas.push(celdas.map(limpiarCelda));
      continue;
    }
    actual = null;
    if (!t) continue;
    if (/^#\s/.test(t) && !titulo) titulo = limpiarTitulo(t);
    ultimoTexto = limpiarTitulo(t) || undefined;
  }
  return { tablas, titulo };
}

/** Texto copiado de Docs o Sheets: columnas con tabuladores (o CSV). */
function tablasDelimitadas(texto: string, sep: string | RegExp): Tabla[] {
  const tablas: Tabla[] = [];
  let actual: Tabla | null = null;
  let ultimoTexto: string | undefined;
  for (const linea of texto.split('\n')) {
    const celdas = partirDelimitado(linea, sep);
    const conDatos = celdas.filter((c) => c.trim()).length;
    if (celdas.length >= 2) {
      // Una fila vacía dentro de la tabla separa bloques.
      if (!actual) {
        if (!conDatos) continue;
        actual = { titulo: ultimoTexto, filas: [] };
        ultimoTexto = undefined;
        tablas.push(actual);
      }
      actual.filas.push(celdas.map(limpiarCelda));
      continue;
    }
    const t = linea.trim();
    if (!t) {
      // Una línea en blanco: si la tabla está a medias, es un bloque nuevo.
      if (actual) actual.filas.push([]);
      continue;
    }
    actual = null;
    ultimoTexto = limpiarTitulo(t) || undefined;
  }
  // Las filas vacías del final no son bloques.
  for (const tb of tablas) {
    while (tb.filas.length && !tb.filas[tb.filas.length - 1].some(Boolean)) {
      tb.filas.pop();
    }
  }
  return tablas;
}

function partirDelimitado(linea: string, sep: string | RegExp): string[] {
  if (sep === '\t') return linea.split('\t');
  // CSV con comillas.
  const ch = sep as string;
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < linea.length; i += 1) {
    const c = linea[i];
    if (q) {
      if (c === '"' && linea[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ch) {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out;
}

function tablasHtml(html: string): { tablas: Tabla[]; titulo?: string } {
  const tablas: Tabla[] = [];
  const re = /<table[\s\S]*?<\/table>/gi;
  let last = 0;
  let titulo: string | undefined;
  for (const m of html.matchAll(re)) {
    const antes = html.slice(last, m.index ?? 0);
    last = (m.index ?? 0) + m[0].length;
    const textos = [...antes.matchAll(/<(h[1-6]|p)[^>]*>([\s\S]*?)<\/\1>/gi)]
      .map((x) => limpiarTitulo(x[2]))
      .filter(Boolean);
    if (!titulo) {
      const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(antes);
      if (h1) titulo = limpiarTitulo(h1[1]) || undefined;
    }
    const filas: string[][] = [];
    // Celdas combinadas hacia abajo (`rowspan`): en las filas de debajo no
    // vienen y todo se correría a la izquierda. Se deja su hueco vacío (como
    // en Markdown: el medio compartido lo entiende `medioDe`).
    const abajo = new Map<number, number>();
    for (const tr of m[0].matchAll(/<tr[\s\S]*?<\/tr>/gi)) {
      const celdas: string[] = [];
      const hueco = () => {
        for (;;) {
          const n = abajo.get(celdas.length) ?? 0;
          if (n <= 0) return;
          abajo.set(celdas.length, n - 1);
          celdas.push('');
        }
      };
      for (const td of tr[0].matchAll(/<t([dh])([^>]*)>([\s\S]*?)<\/t\1>/gi)) {
        hueco();
        const span = Number(/colspan="?(\d+)/i.exec(td[2])?.[1] ?? 1);
        const rows = Number(/rowspan="?(\d+)/i.exec(td[2])?.[1] ?? 1);
        for (let i = 0; i < span; i += 1) {
          if (rows > 1) abajo.set(celdas.length, rows - 1);
          celdas.push(i === 0 ? limpiarCelda(td[3]) : '');
        }
      }
      hueco();
      filas.push(celdas);
    }
    tablas.push({ titulo: textos[textos.length - 1], filas });
  }
  return { tablas, titulo };
}

// ─── Cabeceras ───────────────────────────────────────────────────────────────

type Col = CampoCanal | null;

/** Qué campo es cada cabecera («Canal Manguera» → manguera). */
export function campoDeCabecera(raw: string): Col {
  const h = fold(raw)
    .replace(/[.:º°]/g, '')
    .trim();
  if (!h) return null;
  if (/^(#|n|no|num|numero|fader|ch|canal|strip)$/.test(h)) return 'n';
  if (/manguera|stage ?box|caja|snake|multipar|patch/.test(h))
    return 'manguera';
  if (/mesa|\binput|consola|\bip\b|\bout\b/.test(h)) return 'mesa';
  if (/^(origen|fuente|nombre|instrumento|que|source|canal de)/.test(h))
    return 'origen';
  if (/^(destino|a donde|donde|conecta|destination)/.test(h)) return 'destino';
  if (/^(medio|micro|microfono|cable|modelo|equipo|mic)/.test(h))
    return 'medio';
  if (/^dca/.test(h)) return 'dca';
  return null;
}

// ─── Armar el borrador ───────────────────────────────────────────────────────

/** ¿Qué formato parece? */
export function formatoDe(texto: string): 'md' | 'html' | 'tsv' | 'csv' {
  if (/<table[\s>]/i.test(texto)) return 'html';
  const lineas = texto.split('\n').filter((l) => l.trim());
  if (lineas.some((l) => l.trim().startsWith('|'))) return 'md';
  if (lineas.some((l) => l.includes('\t'))) return 'tsv';
  return 'csv';
}

function separadorCsv(texto: string): string {
  const l = texto.split('\n').find((x) => x.trim()) ?? '';
  return (l.match(/;/g)?.length ?? 0) >= (l.match(/,/g)?.length ?? 0)
    ? ';'
    : ',';
}

export function leerMapeo(texto: string): Borrador {
  const limpio = texto.replace(/\r\n?/g, '\n').replace(/ /g, ' ');
  const formato = formatoDe(limpio);
  let tablas: Tabla[];
  let titulo: string | undefined;
  if (formato === 'md') ({ tablas, titulo } = tablasMarkdown(limpio));
  else if (formato === 'html') ({ tablas, titulo } = tablasHtml(limpio));
  else
    tablas = tablasDelimitadas(
      limpio,
      formato === 'tsv' ? '\t' : separadorCsv(limpio),
    );

  const secciones: Seccion[] = [];
  const canales: Canal[] = [];
  const avisos: string[] = [];

  tablas.forEach((tb, ti) => {
    // La cabecera: la primera fila con texto.
    const hIdx = tb.filas.findIndex((f) => f.some(Boolean));
    if (hIdx < 0) return;
    const cab = tb.filas[hIdx];
    const cols = cab.map(campoDeCabecera);
    const sid = `s${ti + 1}`;
    const tituloSec = tb.titulo ?? '';
    const tieneOrigen = cols.includes('origen');
    const tieneCanal = cols.includes('mesa') || cols.includes('manguera');
    const esSalida =
      /salida|envio|output|\bout\b|send/.test(fold(tituloSec)) ||
      (tieneOrigen && !cols.includes('n') && !cols.includes('dca'));
    const k: Seccion['k'] =
      tieneOrigen && tieneCanal ? (esSalida ? 'salidas' : 'entradas') : 'tabla';
    const banco = /\bbanco\s+([a-z0-9]+)\b/i.exec(tituloSec)?.[1];
    const sec: Seccion = {
      id: sid,
      t:
        tituloSec ||
        (k === 'entradas'
          ? 'Entradas'
          : k === 'salidas'
            ? 'Salidas'
            : cab.find(Boolean) || `Tabla ${ti + 1}`),
      k,
      o: ti + 1,
      ...(banco && { banco: banco.toUpperCase() }),
      // La cabecera tal cual: la vista de tabla la enseña como el documento.
      cols: cab,
    };
    secciones.push(sec);

    let bloque = 0;
    let enBloque = 0;
    let o = 0;
    for (const fila of tb.filas.slice(hIdx + 1)) {
      if (!fila.some(Boolean)) {
        if (enBloque) {
          bloque += 1;
          enBloque = 0;
        }
        continue;
      }
      o += 1;
      enBloque += 1;
      const c: Canal = { id: `${sid}c${o}`, s: sid, o, b: bloque, origen: '' };
      if (k === 'tabla') {
        c.vals = cab.map((_, i) => fila[i] ?? '');
        c.origen = fila[0] ?? '';
      } else {
        const extra: Record<string, string> = {};
        cab.forEach((h, i) => {
          const v = fila[i] ?? '';
          const campo = cols[i];
          if (!v) return;
          if (campo && !c[campo]) c[campo] = v;
          else if (campo) c[campo] = `${c[campo]} · ${v}`;
          else extra[claveFirebase(h || `Columna ${i + 1}`)] = v;
        });
        if (fila.length > cab.length) {
          fila.slice(cab.length).forEach((v, i) => {
            if (v) extra[`Columna ${cab.length + i + 1}`] = v;
          });
        }
        if (Object.keys(extra).length) c.extra = extra;
      }
      canales.push(c);
    }
    if (!o) avisos.push(`La tabla «${sec.t}» no tiene filas.`);
  });

  if (!secciones.length) {
    avisos.push(
      'No se ha encontrado ninguna tabla. Descarga el documento como Markdown (Archivo → Descargar → Markdown) o copia la tabla entera.',
    );
  }
  return { secciones, canales, ...(titulo && { titulo }), avisos };
}

// ─── Enlaces de Google Docs ──────────────────────────────────────────────────

/** El id de un documento de Google Docs a partir de su enlace. */
export function idGoogleDoc(url: string): string | undefined {
  const m =
    /docs\.google\.com\/document\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]{20,})/.exec(
      url,
    );
  return m?.[1];
}

/** Dónde descargarlo en Markdown (el documento tiene que estar compartido). */
export const exportGoogleDoc = (docId: string, format: 'md' | 'html' = 'md') =>
  `https://docs.google.com/document/d/${docId}/export?format=${format}`;

/** «2026 - Mapeo Edificio Hucha.md» → «Mapeo Edificio Hucha 2026». */
export function tituloDeFichero(nombre: string): string {
  const base = nombre.replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' ');
  const anio = /^(\d{4})\s*[-–—]\s*(.+)$/.exec(base.trim());
  if (anio) return `${anio[2].trim()} ${anio[1]}`;
  return base.trim();
}

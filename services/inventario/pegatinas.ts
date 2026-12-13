/**
 * Hoja de pegatinas QR del inventario técnico (`13-inventario-tecnico.md`
 * I-08, F3): un HTML A4 con la rejilla en milímetros de hojas de etiquetas
 * que se compran hechas, para que cada QR caiga dentro de su pegatina.
 *
 * El QR se dibuja aquí mismo como SVG a partir de la matriz de `qrcode`
 * (`lib/core/qrcode`, sin canvas ni `fs`): vale igual en el móvil (Hermes,
 * `expo-print`), en la web y en los tests.
 */
import { ZoneTapeColors } from '@/constants/theme';
import type { Pegatina } from './codes';

export type FormatoId = 'grande' | 'pequena';

export interface Formato {
  id: FormatoId;
  label: string;
  detalle: string;
  cols: number;
  rows: number;
  /** Tamaño de cada pegatina (mm). */
  w: number;
  h: number;
  /** Margen de la hoja hasta la primera pegatina (mm). */
  top: number;
  left: number;
  /** De una pegatina a la siguiente, hueco incluido (mm). */
  pitchX: number;
  pitchY: number;
}

export const FORMATOS: readonly Formato[] = [
  {
    id: 'grande',
    label: 'Grandes · 24 por hoja',
    detalle:
      'A4 de 3 × 8, 70 × 37 mm (Apli 1273, Avery 3474). Cajas y equipos.',
    cols: 3,
    rows: 8,
    w: 70,
    h: 37,
    top: 0.5,
    left: 0,
    pitchX: 70,
    pitchY: 37,
  },
  {
    id: 'pequena',
    label: 'Pequeñas · 65 por hoja',
    detalle:
      'A4 de 5 × 13, 38,1 × 21,2 mm (Avery L7651). Micros, cables gordos.',
    cols: 5,
    rows: 13,
    w: 38.1,
    h: 21.2,
    top: 10.7,
    left: 4.75,
    pitchX: 40.64,
    pitchY: 21.2,
  },
];

export function formatoDe(id: FormatoId): Formato {
  return FORMATOS.find((f) => f.id === id) ?? FORMATOS[0];
}

/** Pegatinas por hoja. */
export function porHoja(f: Formato): number {
  return f.cols * f.rows;
}

type QrMatrix = { size: number; data: ArrayLike<number | boolean> };
type QrCore = {
  create: (
    text: string,
    opts: { errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H' },
  ) => { modules: QrMatrix };
};

let core: QrCore | undefined;
function qrCore(): QrCore {
  // El núcleo de `qrcode` (el mismo que usa `react-native-qrcode-svg`): solo
  // calcula la matriz, sin canvas ni ficheros.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  core ??= require('qrcode/lib/core/qrcode') as QrCore;
  return core;
}

/** El QR de `text` como SVG (un solo `path`, módulos de 1 × 1). */
export function qrSvg(text: string): string {
  const { size, data } = qrCore().create(text, {
    errorCorrectionLevel: 'M',
  }).modules;
  let d = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (data[y * size + x]) d += `M${x} ${y}h1v1h-1z`;
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" ` +
    `shape-rendering="crispEdges"><path fill="#000" d="${d}"/></svg>`
  );
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const mm = (n: number) => `${Math.round(n * 100) / 100}mm`;

function pegatina(p: Pegatina, f: Formato, i: number): string {
  const col = i % f.cols;
  const row = Math.floor(i / f.cols) % f.rows;
  const left = f.left + col * f.pitchX;
  const top = f.top + row * f.pitchY;
  const small = f.id === 'pequena';
  const pad = small ? 1.6 : 3;
  const qr = f.h - pad * 2;
  // Punto con el color de la cinta de la zona, junto al título (una banda en
  // el borde se confunde con la pegatina de al lado).
  const dot = p.color
    ? `<span class="dot" style="background:${ZoneTapeColors[p.color]}"></span>`
    : '';
  const sub =
    !small && p.sub ? `<div class="sub">${escapeHtml(p.sub)}</div>` : '';
  return (
    `<div class="st" style="left:${mm(left)};top:${mm(top)};` +
    `width:${mm(f.w)};height:${mm(f.h)};padding:${mm(pad)}">` +
    `<div class="qr" style="width:${mm(qr)};height:${mm(qr)}">` +
    `${qrSvg(p.code)}</div>` +
    `<div class="txt">` +
    `<div class="title">${dot}${escapeHtml(p.title)}</div>${sub}` +
    `<div class="code">${escapeHtml(p.code)}</div>` +
    `</div></div>`
  );
}

/**
 * El documento entero: una página A4 por cada `cols × rows` pegatinas, en el
 * orden recibido (por filas).
 */
export async function pegatinasHtml(
  pegatinas: Pegatina[],
  formato: FormatoId,
): Promise<string> {
  const f = formatoDe(formato);
  const n = porHoja(f);
  const pages: string[] = [];
  for (let start = 0; start < pegatinas.length; start += n) {
    const items = pegatinas
      .slice(start, start + n)
      .map((p, k) => pegatina(p, f, k))
      .join('');
    pages.push(`<section class="page">${items}</section>`);
  }
  const small = f.id === 'pequena';
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<title>Pegatinas QR</title>
<style>
@page { size: A4; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 210mm; background: #fff; color: #000; }
body { font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif;
  -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { position: relative; width: 210mm; height: 297mm; overflow: hidden;
  page-break-after: always; break-after: page; }
.page:last-child { page-break-after: auto; break-after: auto; }
.st { position: absolute; display: flex; align-items: center;
  gap: ${small ? '1.4mm' : '2.5mm'}; overflow: hidden; }
.qr { flex: none; }
.qr svg { display: block; width: 100%; height: 100%; }
.txt { flex: 1; min-width: 0; display: flex; flex-direction: column;
  gap: ${small ? '0.6mm' : '1mm'}; }
.title { font-weight: 700; font-size: ${small ? '6.5pt' : '10.5pt'};
  line-height: 1.15; overflow: hidden; display: -webkit-box;
  -webkit-box-orient: vertical; -webkit-line-clamp: ${small ? 2 : 3};
  word-break: break-word; }
.sub { font-size: 7.5pt; opacity: 0.7; line-height: 1.15; overflow: hidden;
  white-space: nowrap; text-overflow: ellipsis; }
.code { font-family: 'SF Mono', Menlo, Consolas, monospace;
  font-size: ${small ? '6pt' : '8.5pt'}; letter-spacing: 0.02em;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dot { display: inline-block; width: ${small ? '2mm' : '3mm'};
  height: ${small ? '2mm' : '3mm'}; border-radius: 50%;
  margin-right: ${small ? '0.8mm' : '1.2mm'}; vertical-align: 0;
  border: 0.2mm solid #000; }
</style></head>
<body>${pages.join('\n')}</body></html>`;
}

/**
 * Categorías, tipos y campos del material técnico
 * (`docs/planes/fork-cantoral/13-inventario-tecnico.md` I-11).
 *
 * Vive en el código (no en Firebase) para que el alta sea **tocar chips**:
 * cada tipo dice qué campos tiene, qué valores rápidos se ofrecen, si se
 * cuenta en lote (cables) o uno a uno (micros) y cómo se llama solo
 * («XLR 10 m», «Regleta 6 tomas 3 m»). Lo raro cabe en «Otro» y en los
 * conectores libres.
 *
 * Lógica PURA: `__tests__/inventarioTaxonomy.test.ts`.
 */

// ─── Conectores ──────────────────────────────────────────────────────────────

export const CONNECTORS = [
  { id: 'xlr-m', label: 'XLR macho', short: 'XLR M' },
  { id: 'xlr-h', label: 'XLR hembra', short: 'XLR H' },
  { id: 'jack', label: 'Jack 6,3 mono', short: 'Jack' },
  { id: 'jack-st', label: 'Jack 6,3 estéreo', short: 'Jack TRS' },
  { id: 'mini', label: 'Minijack 3,5', short: 'Minijack' },
  { id: 'rca', label: 'RCA', short: 'RCA' },
  { id: 'speakon', label: 'Speakon', short: 'Speakon' },
  { id: 'xlr5-m', label: 'XLR 5 pines macho', short: 'XLR5 M' },
  { id: 'xlr5-h', label: 'XLR 5 pines hembra', short: 'XLR5 H' },
  { id: 'powercon', label: 'powerCON', short: 'powerCON' },
  { id: 'schuko', label: 'Schuko (enchufe)', short: 'Schuko' },
  { id: 'iec', label: 'IEC (tres agujeros)', short: 'IEC' },
  { id: 'usb-a', label: 'USB-A', short: 'USB-A' },
  { id: 'usb-c', label: 'USB-C', short: 'USB-C' },
  { id: 'hdmi', label: 'HDMI', short: 'HDMI' },
  { id: 'rj45', label: 'RJ45 (red)', short: 'RJ45' },
] as const;

const CONNECTOR = new Map<string, { label: string; short: string }>(
  CONNECTORS.map((c) => [c.id, c]),
);

/** Lo que se ve de un conector: el de la lista o el texto libre («Banana»). */
export function connectorShort(v: unknown): string | undefined {
  if (typeof v !== 'string' || !v.trim()) return undefined;
  return CONNECTOR.get(v)?.short ?? v.trim();
}

export function connectorLabel(v: unknown): string | undefined {
  if (typeof v !== 'string' || !v.trim()) return undefined;
  return CONNECTOR.get(v)?.label ?? v.trim();
}

// ─── Campos ──────────────────────────────────────────────────────────────────

export type SpecKey =
  | 'len'
  | 'a'
  | 'b'
  | 'tomas'
  | 'pulg'
  | 'w'
  | 'canales'
  | 'entradas'
  | 'salidas'
  | 'talla'
  | 'activa';

export type SpecValue = string | number | boolean;
export type Specs = Partial<Record<SpecKey, SpecValue>>;

export interface SpecField {
  key: SpecKey;
  label: string;
  kind: 'num' | 'con' | 'choice' | 'bool';
  unit?: string;
  /** Valores rápidos en chips (el resto, a mano). */
  quick?: readonly (string | number)[];
}

export const SPEC_FIELDS: Record<SpecKey, SpecField> = {
  len: {
    key: 'len',
    label: 'Largo',
    kind: 'num',
    unit: 'm',
    quick: [0.5, 1, 2, 3, 5, 10, 15, 20, 25, 50],
  },
  a: { key: 'a', label: 'Extremo A', kind: 'con' },
  b: { key: 'b', label: 'Extremo B', kind: 'con' },
  tomas: {
    key: 'tomas',
    label: 'Tomas',
    kind: 'num',
    quick: [1, 3, 4, 5, 6, 8],
  },
  pulg: {
    key: 'pulg',
    label: 'Pulgadas',
    kind: 'num',
    unit: '"',
    quick: [5, 8, 10, 12, 15, 18],
  },
  w: { key: 'w', label: 'Potencia', kind: 'num', unit: 'W' },
  canales: {
    key: 'canales',
    label: 'Canales',
    kind: 'num',
    quick: [4, 8, 12, 16, 24, 32],
  },
  entradas: {
    key: 'entradas',
    label: 'Entradas',
    kind: 'num',
    quick: [4, 8, 12, 16, 24],
  },
  salidas: {
    key: 'salidas',
    label: 'Salidas',
    kind: 'num',
    quick: [2, 4, 8],
  },
  talla: {
    key: 'talla',
    label: 'Tamaño',
    kind: 'choice',
    quick: ['Grande', 'Mediano', 'Pequeño', 'Mini'],
  },
  activa: { key: 'activa', label: 'Activa', kind: 'bool' },
};

// ─── Categorías y tipos ──────────────────────────────────────────────────────

export interface TipoDef {
  id: string;
  label: string;
  specs: readonly SpecKey[];
  /** Valores de partida (los conectores de un XLR). */
  defaults?: Specs;
  /** Se cuenta en lote (sin código por pieza) salvo que se diga otra cosa. */
  lote?: boolean;
  /** Es un contenedor: flight case, bolsa, maleta… */
  caja?: boolean;
  /** Modelos habituales: un toque y quedan la marca y el modelo. */
  modelos?: readonly Modelo[];
}

export interface Modelo {
  marca: string;
  modelo: string;
}

const m = (marca: string, ...modelos: string[]): Modelo[] =>
  modelos.map((modelo) => ({ marca, modelo }));

export type Glyph =
  | 'cable'
  | 'power'
  | 'speaker'
  | 'mic'
  | 'tune'
  | 'settings-input-component'
  | 'lightbulb'
  | 'mic-external-on'
  | 'piano'
  | 'luggage'
  | 'videocam'
  | 'inventory-2';

export interface CategoryDef {
  id: string;
  label: string;
  icon: Glyph;
  /** Por defecto para sus tipos. */
  lote?: boolean;
  tipos: readonly TipoDef[];
}

const CABLE = ['a', 'b', 'len'] as const;

export const CATEGORIES = [
  {
    id: 'cables',
    label: 'Cables de señal',
    icon: 'cable',
    lote: true,
    tipos: [
      {
        id: 'xlr',
        label: 'XLR',
        specs: CABLE,
        defaults: { a: 'xlr-m', b: 'xlr-h' },
      },
      {
        id: 'jack',
        label: 'Jack',
        specs: CABLE,
        defaults: { a: 'jack', b: 'jack' },
      },
      {
        id: 'jack-xlr',
        label: 'Jack-XLR',
        specs: CABLE,
        defaults: { a: 'jack', b: 'xlr-m' },
      },
      {
        id: 'rca',
        label: 'RCA',
        specs: CABLE,
        defaults: { a: 'rca', b: 'rca' },
      },
      {
        id: 'minijack',
        label: 'Minijack',
        specs: CABLE,
        defaults: { a: 'mini', b: 'mini' },
      },
      {
        id: 'speakon',
        label: 'Speakon',
        specs: CABLE,
        defaults: { a: 'speakon', b: 'speakon' },
      },
      {
        id: 'dmx',
        label: 'DMX',
        specs: CABLE,
        defaults: { a: 'xlr-m', b: 'xlr-h' },
      },
      {
        id: 'hdmi',
        label: 'HDMI',
        specs: CABLE,
        defaults: { a: 'hdmi', b: 'hdmi' },
      },
      {
        id: 'red',
        label: 'Red',
        specs: CABLE,
        defaults: { a: 'rj45', b: 'rj45' },
      },
      {
        id: 'usb',
        label: 'USB',
        specs: CABLE,
        defaults: { a: 'usb-a', b: 'usb-c' },
      },
      { id: 'otro', label: 'Otro cable', specs: CABLE },
    ],
  },
  {
    id: 'corriente',
    label: 'Corriente',
    icon: 'power',
    lote: true,
    tipos: [
      {
        id: 'alimentacion',
        label: 'Cable de alimentación',
        specs: CABLE,
        defaults: { a: 'schuko', b: 'iec' },
      },
      {
        id: 'alargador',
        label: 'Alargador',
        specs: ['len', 'tomas'],
        defaults: { tomas: 1 },
      },
      { id: 'regleta', label: 'Regleta', specs: ['tomas', 'len'] },
      { id: 'rollo', label: 'Rollo de cable', specs: ['len', 'tomas'] },
      {
        id: 'powercon',
        label: 'powerCON',
        specs: CABLE,
        defaults: { a: 'powercon', b: 'powercon' },
      },
      { id: 'otro', label: 'Otro de corriente', specs: CABLE },
    ],
  },
  {
    id: 'altavoces',
    label: 'Altavoces',
    icon: 'speaker',
    tipos: [
      { id: 'activo', label: 'Altavoz activo', specs: ['pulg', 'w'] },
      { id: 'pasivo', label: 'Altavoz pasivo', specs: ['pulg', 'w'] },
      { id: 'monitor', label: 'Monitor', specs: ['pulg', 'w'] },
      { id: 'bateria', label: 'Altavoz con batería', specs: ['pulg', 'w'] },
      { id: 'sub', label: 'Subgrave', specs: ['pulg', 'w'] },
      {
        id: 'compacto',
        label: 'Equipo compacto',
        specs: ['w', 'canales'],
        modelos: [...m('Yamaha', 'Stagepas 400BT', 'Stagepas 600BT')],
      },
      { id: 'columna', label: 'Columna', specs: ['w'] },
    ],
  },
  {
    id: 'micros',
    label: 'Micros',
    icon: 'mic',
    tipos: [
      {
        id: 'dinamico',
        label: 'Micro dinámico',
        specs: [],
        modelos: [...m('Shure', 'SM58', 'SM57', 'Beta 58A', 'Beta 57A')],
      },
      {
        id: 'condensador',
        label: 'Micro de condensador',
        specs: [],
        modelos: [...m('Shure', 'PGA81', 'SM81'), ...m('AKG', 'C1000')],
      },
      { id: 'ambiente', label: 'Micro ambiente', specs: [] },
      {
        id: 'bombo',
        label: 'Micro de bombo',
        specs: [],
        modelos: [...m('Shure', 'Beta 52A', 'PGA52'), ...m('AKG', 'D112')],
      },
      { id: 'inalambrico', label: 'Micro inalámbrico', specs: [] },
      { id: 'receptor', label: 'Receptor inalámbrico', specs: ['canales'] },
      { id: 'diadema', label: 'Diadema o solapa', specs: [] },
    ],
  },
  {
    id: 'mesas',
    label: 'Mesas y procesado',
    icon: 'tune',
    tipos: [
      { id: 'sonido', label: 'Mesa de sonido', specs: ['canales'] },
      { id: 'luces', label: 'Mesa de luces', specs: ['canales'] },
      {
        id: 'manguera',
        label: 'Manguera',
        specs: ['entradas', 'salidas', 'len'],
      },
      { id: 'di', label: 'Caja de inyección', specs: ['canales', 'activa'] },
      { id: 'interfaz', label: 'Tarjeta de sonido', specs: ['canales'] },
      { id: 'etapa', label: 'Etapa de potencia', specs: ['w', 'canales'] },
      { id: 'router', label: 'Router o wifi', specs: [] },
      { id: 'otro', label: 'Otro aparato', specs: [] },
    ],
  },
  {
    id: 'adaptadores',
    label: 'Adaptadores',
    icon: 'settings-input-component',
    lote: true,
    tipos: [
      { id: 'adaptador', label: 'Adaptador', specs: ['a', 'b'] },
      {
        id: 'dmx',
        label: 'Conversor DMX',
        specs: ['a', 'b'],
        defaults: { a: 'xlr5-m', b: 'xlr-h' },
      },
      {
        id: 'cambiador',
        label: 'Cambiador de sexo',
        specs: ['a', 'b'],
        defaults: { a: 'xlr-m', b: 'xlr-m' },
      },
      { id: 'y', label: 'Cable en Y', specs: ['a', 'b'] },
      { id: 'otro', label: 'Otro adaptador', specs: ['a', 'b'] },
    ],
  },
  {
    id: 'luces',
    label: 'Iluminación',
    icon: 'lightbulb',
    tipos: [
      { id: 'cabeza', label: 'Cabeza móvil', specs: ['w'] },
      { id: 'par', label: 'PAR LED', specs: ['w'] },
      { id: 'barra', label: 'Barra LED', specs: ['w'] },
      { id: 'foco', label: 'Foco', specs: ['w'] },
      { id: 'canon', label: 'Cañón de seguimiento', specs: ['w'] },
      { id: 'humo', label: 'Máquina de humo', specs: [] },
      { id: 'truss', label: 'Truss', specs: ['len'] },
      { id: 'otro', label: 'Otra luz', specs: [] },
    ],
  },
  {
    id: 'soportes',
    label: 'Pies y soportes',
    icon: 'mic-external-on',
    tipos: [
      { id: 'pie-micro', label: 'Pie de micro', specs: ['talla'] },
      { id: 'atril', label: 'Atril', specs: [] },
      { id: 'guitarra', label: 'Soporte de guitarra', specs: ['talla'] },
      { id: 'ipad', label: 'Soporte de iPad', specs: [] },
      { id: 'teclado', label: 'Soporte de teclado', specs: [] },
      { id: 'altavoz', label: 'Pie de altavoz', specs: [] },
      { id: 'otro', label: 'Otro soporte', specs: [] },
    ],
  },
  {
    id: 'instrumentos',
    label: 'Instrumentos',
    icon: 'piano',
    tipos: [
      { id: 'guitarra', label: 'Guitarra', specs: [] },
      { id: 'bajo', label: 'Bajo', specs: [] },
      { id: 'piano', label: 'Piano', specs: [] },
      { id: 'patas', label: 'Patas de piano', specs: [] },
      { id: 'bateria', label: 'Batería', specs: [] },
      { id: 'cajon', label: 'Cajón flamenco', specs: [] },
      { id: 'percusion', label: 'Percusión', specs: [] },
      { id: 'otro', label: 'Otro instrumento', specs: [] },
    ],
  },
  {
    id: 'cajas',
    label: 'Cajas y fundas',
    icon: 'luggage',
    tipos: [
      { id: 'flight', label: 'Flight case', specs: [], caja: true },
      { id: 'maleta', label: 'Maleta', specs: [], caja: true },
      { id: 'bolsa', label: 'Bolsa', specs: [], caja: true },
      { id: 'caja', label: 'Caja', specs: [], caja: true },
      { id: 'funda', label: 'Funda', specs: [], caja: true },
      { id: 'rack', label: 'Rack', specs: [], caja: true },
    ],
  },
  {
    id: 'video',
    label: 'Vídeo',
    icon: 'videocam',
    tipos: [
      { id: 'proyector', label: 'Proyector', specs: [] },
      { id: 'pantalla', label: 'Pantalla', specs: ['pulg'] },
      { id: 'camara', label: 'Cámara', specs: [] },
      { id: 'otro', label: 'Otro de vídeo', specs: [] },
    ],
  },
  {
    id: 'otros',
    label: 'Otros',
    icon: 'inventory-2',
    tipos: [{ id: 'otro', label: 'Otra cosa', specs: [] }],
  },
] as const satisfies readonly CategoryDef[];

export type CatId = (typeof CATEGORIES)[number]['id'];

const CAT = new Map<string, CategoryDef>(
  CATEGORIES.map((c) => [c.id, c as CategoryDef]),
);

export const isCatId = (v: unknown): v is CatId =>
  typeof v === 'string' && CAT.has(v);

export function categoryOf(id: string): CategoryDef {
  return CAT.get(id) ?? (CAT.get('otros') as CategoryDef);
}

export function tipoOf(cat: string, tipo?: string): TipoDef | undefined {
  return tipo ? categoryOf(cat).tipos.find((t) => t.id === tipo) : undefined;
}

/** ¿Se cuenta en lote por defecto? (cables sí, micros no). */
export function defaultLote(cat: string, tipo?: string): boolean {
  const t = tipoOf(cat, tipo);
  if (t?.lote !== undefined) return t.lote;
  if (t?.caja) return false;
  return categoryOf(cat).lote === true;
}

export function isCajaTipo(cat: string, tipo?: string): boolean {
  return tipoOf(cat, tipo)?.caja === true;
}

/** Los campos de un tipo (sin tipo: ninguno). */
export function specFields(cat: string, tipo?: string): SpecField[] {
  return (tipoOf(cat, tipo)?.specs ?? []).map((k) => SPEC_FIELDS[k]);
}

// ─── Lectura y texto de los campos ───────────────────────────────────────────

const SPEC_KEYS = new Set<string>(Object.keys(SPEC_FIELDS));

/** Campos válidos de lo que llegue de Firebase (sin fiarse). */
export function parseSpecs(v: unknown): Specs | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const out: Specs = {};
  for (const [k, raw] of Object.entries(v as Record<string, unknown>)) {
    if (!SPEC_KEYS.has(k)) continue;
    const f = SPEC_FIELDS[k as SpecKey];
    if (f.kind === 'num') {
      const n = typeof raw === 'number' ? raw : Number(raw);
      if (Number.isFinite(n) && n > 0) out[f.key] = Math.round(n * 100) / 100;
    } else if (f.kind === 'bool') {
      if (typeof raw === 'boolean') out[f.key] = raw;
    } else if (typeof raw === 'string' && raw.trim()) {
      out[f.key] = raw.trim().slice(0, 40);
    }
  }
  return Object.keys(out).length ? out : undefined;
}

/** «2,5» con coma, sin ceros de sobra. */
export function numLabel(n: number): string {
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

/** Texto de un campo con su unidad («10 m», «12"», «Sí»). */
export function specText(key: SpecKey, v: SpecValue | undefined): string {
  if (v === undefined || v === '') return '';
  const f = SPEC_FIELDS[key];
  if (f.kind === 'con') return connectorShort(v) ?? '';
  if (f.kind === 'bool') return v ? 'Sí' : 'No';
  if (typeof v === 'number') {
    if (key === 'tomas') return `${numLabel(v)} ${v === 1 ? 'toma' : 'tomas'}`;
    if (f.unit === '"') return `${numLabel(v)}"`;
    if (f.unit) return `${numLabel(v)} ${f.unit}`;
    return numLabel(v);
  }
  return String(v);
}

/** Los campos en una línea («XLR M → XLR H · 10 m»), para la ficha. */
export function specsLine(cat: string, tipo: string | undefined, s?: Specs) {
  if (!s) return '';
  const fields = specFields(cat, tipo);
  const keys = fields.length
    ? fields.map((f) => f.key)
    : (Object.keys(s) as SpecKey[]);
  const out: string[] = [];
  if (s.a !== undefined || s.b !== undefined) {
    out.push(
      [connectorShort(s.a) ?? '?', connectorShort(s.b) ?? '?'].join(' → '),
    );
  }
  for (const k of keys) {
    if (k === 'a' || k === 'b' || s[k] === undefined) continue;
    const label = SPEC_FIELDS[k];
    const text = specText(k, s[k]);
    if (!text) continue;
    out.push(
      label.kind === 'num' && !label.unit && k !== 'tomas'
        ? `${text} ${label.label.toLowerCase()}`
        : label.kind === 'bool'
          ? `${label.label}: ${text}`
          : text,
    );
  }
  return out.join(' · ');
}

// ─── Nombre automático ───────────────────────────────────────────────────────

/**
 * El nombre que se propone al dar de alta, para no escribir:
 *
 * - Cables y adaptadores: el tipo, los conectores si no son los de siempre y
 *   el largo («XLR 10 m», «XLR M-M 3 m», «Adaptador Jack → XLR H»).
 * - Regletas y alargadores: «Regleta 6 tomas 3 m».
 * - Lo demás: marca y modelo si los hay («Shure SM58»); si no, el tipo con
 *   su medida o tamaño («Altavoz activo 12"», «Pie de micro pequeño»).
 */
export function autoName(input: {
  cat: string;
  tipo?: string;
  specs?: Specs;
  marca?: string;
  modelo?: string;
}): string {
  const { cat, specs = {} } = input;
  const t = tipoOf(cat, input.tipo);
  const marcaModelo = [input.marca, input.modelo]
    .map((x) => x?.trim())
    .filter(Boolean)
    .join(' ');
  const len = typeof specs.len === 'number' ? ` ${numLabel(specs.len)} m` : '';
  const conns = t?.specs.includes('a') ?? false;

  if (!t) return marcaModelo || categoryOf(cat).label;

  if (conns && (cat === 'adaptadores' || t.id === 'otro' || t.id === 'y')) {
    const a = connectorShort(specs.a);
    const b = connectorShort(specs.b);
    const ends = a || b ? ` ${a ?? '?'} → ${b ?? '?'}` : '';
    const base = cat === 'adaptadores' ? t.label : t.label;
    return `${base}${ends}${len}`.trim();
  }
  if (conns) {
    const d = t.defaults ?? {};
    const same = specs.a === d.a && specs.b === d.b;
    const unset = specs.a === undefined && specs.b === undefined;
    let ends = '';
    if (!same && !unset) {
      const a = connectorShort(specs.a) ?? '?';
      const b = connectorShort(specs.b) ?? '?';
      // «XLR M-M»: si los dos empiezan igual que el tipo, solo los sexos.
      const strip = (s: string) =>
        s.startsWith(`${t.label} `) ? s.slice(t.label.length + 1) : null;
      const sa = strip(a);
      const sb = strip(b);
      ends = sa && sb ? ` ${sa}-${sb}` : ` ${a} → ${b}`;
    }
    const name = t.id === 'alimentacion' ? 'Cable de alimentación' : t.label;
    return `${name}${ends}${len}`;
  }
  if (t.id === 'regleta' || t.id === 'alargador' || t.id === 'rollo') {
    const tomas =
      typeof specs.tomas === 'number' &&
      !(t.id !== 'regleta' && specs.tomas === 1)
        ? ` ${specText('tomas', specs.tomas)}`
        : '';
    return `${t.label}${tomas}${len}`;
  }
  if (marcaModelo) return marcaModelo;
  if (typeof specs.pulg === 'number')
    return `${t.label} ${numLabel(specs.pulg)}"`;
  if (typeof specs.talla === 'string')
    return `${t.label} ${specs.talla.toLowerCase()}`;
  if (typeof specs.canales === 'number' && t.id !== 'otro')
    return `${t.label} ${numLabel(specs.canales)} canales`;
  if (t.id === 'manguera' && typeof specs.entradas === 'number') {
    const out = typeof specs.salidas === 'number' ? `×${specs.salidas}` : '';
    return `${t.label} ${specs.entradas}${out}${len}`;
  }
  if (t.id === 'truss') return `${t.label}${len}`;
  return t.label;
}

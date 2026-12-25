/**
 * Mapeo de direcciones (`docs/planes/fork-cantoral/14-mapeo-de-direcciones.md`):
 * el «contrato» entre el escenario y la mesa. Qué entra por cada canal (el
 * micro de la chica 2, un Shure Beta), por dónde viaja (QU-PAC · D2), dónde
 * llega a la mesa (IP22), en qué fader y banco está (F2) y a qué DCA va.
 *
 * - Va en `tecnica/mapeos/lista/<id>` (el índice) y
 *   `tecnica/mapeos/datos/<id>` (secciones, canales, estados, notas y la
 *   revisión con IA). Puede ir **suelto** o **de un montaje** (`montaje`).
 * - Cada canal tiene su **estado**: por conectar → conectado → probado, o
 *   falla. Lo marca cualquiera, en tiempo real, con sus iniciales.
 * - Las columnas que se conocen (#, Origen, Destino, Canal manguera, Canal
 *   mesa, Medio, DCA) van a su campo; lo nuevo que se invente va en `extra`
 *   y se enseña igual.
 *
 * Lógica PURA: `__tests__/mapeoModel.test.ts`.
 */
import {
  fold,
  getIn,
  setIn,
  newId,
  type Change,
} from '@/services/montaje/model';

export { fold, getIn, setIn, newId, type Change };

type Raw = Record<string, unknown>;

const isObj = (v: unknown): v is Raw =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim() : undefined;
const num = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;

// ─── Tipos ───────────────────────────────────────────────────────────────────

/**
 * entradas = canales que entran a la mesa (un banco de faders) · salidas =
 * envíos (PA, monitores) · tabla = lo demás de la mesa (DCA, mute groups,
 * assign…), tal cual.
 */
export type SeccionK = 'entradas' | 'salidas' | 'tabla';

export interface Seccion {
  id: string;
  /** Como venía: «Entradas → Banco F». */
  t: string;
  k: SeccionK;
  o: number;
  /** La capa o banco de faders («F»): da nombre a los faders («F2»). */
  banco?: string;
  /** Cabecera de una tabla suelta («DCA», «Nº», «Botón»). */
  cols?: string[];
}

export interface Canal {
  id: string;
  /** Su sección. */
  s: string;
  o: number;
  /**
   * Bloque dentro de la sección: las filas en blanco del documento separan
   * los faders de cuatro en cuatro, como en la mesa de verdad.
   */
  b: number;
  /** El número de la fila (el fader dentro del banco). */
  n?: string;
  origen: string;
  destino?: string;
  manguera?: string;
  mesa?: string;
  medio?: string;
  dca?: string;
  /** Filas de una tabla suelta: sus celdas. */
  vals?: string[];
  /** Columnas que no se conocen: cabecera → valor. */
  extra?: Record<string, string>;
}

export type Estado = 'pend' | 'con' | 'ok' | 'falla';

export const ESTADOS: { id: Estado; label: string; short: string }[] = [
  { id: 'pend', label: 'Por conectar', short: 'Por conectar' },
  { id: 'con', label: 'Conectado', short: 'Conectado' },
  { id: 'ok', label: 'Probado', short: 'Probado' },
  { id: 'falla', label: 'Falla', short: 'Falla' },
];

export const estadoLabel = (e: Estado): string =>
  ESTADOS.find((x) => x.id === e)?.label ?? e;

export interface Marca {
  s: Exclude<Estado, 'pend'>;
  at: number;
  by?: string;
}

export type NotaK = 'falla' | 'cambio' | 'nota';

export interface Nota {
  id: string;
  at: number;
  by?: string;
  /** El canal del que habla (sin él, es del mapeo entero). */
  c?: string;
  txt: string;
  k: NotaK;
}

/** `mejora`: no está mal, pero se puede hacer mejor (la IA lo sugiere). */
export type Nivel = 'error' | 'aviso' | 'duda' | 'mejora';

/** Algo que no cuadra: lo encuentra la revisión automática o la IA. */
export interface Hallazgo {
  id: string;
  nivel: Nivel;
  txt: string;
  /** Los canales afectados (para ir a ellos). */
  canales: string[];
  /** Un arreglo de un toque: poner `valor` en `campo` del canal `c`. */
  fix?: { c: string; campo: CampoCanal; valor: string };
  /** De dónde sale: la revisión de la app o la IA. */
  src?: 'app' | 'ia';
}

export type CampoCanal =
  | 'n'
  | 'origen'
  | 'destino'
  | 'manguera'
  | 'mesa'
  | 'medio'
  | 'dca';

export const CAMPOS: { id: CampoCanal; label: string }[] = [
  { id: 'n', label: 'Nº' },
  { id: 'origen', label: 'Origen' },
  { id: 'destino', label: 'Destino' },
  { id: 'manguera', label: 'Canal manguera' },
  { id: 'mesa', label: 'Canal mesa' },
  { id: 'medio', label: 'Medio' },
  { id: 'dca', label: 'DCA' },
];

export const campoLabel = (c: CampoCanal): string =>
  CAMPOS.find((x) => x.id === c)?.label ?? c;

/**
 * La revisión con IA, **compartida**: todos ven que se ha pedido («La IA lo
 * está mirando · lo pidió DP»), cuándo ha contestado y qué ha dicho. La
 * escribe la función `revisarMapeo` (también si quien la pidió cierra la
 * app); la app solo pone «pidiendo» al pedirla y «error» si la llamada falla.
 */
export type IaEstado = 'pidiendo' | 'listo' | 'error';

export interface RevisionIa {
  estado: IaEstado;
  /** Cuándo se pidió (la última vez). */
  pedido: number;
  /** Quién la pidió (iniciales). */
  by?: string;
  /** Cuándo contestó. */
  at?: number;
  items: Hallazgo[];
  /** Un resumen de una frase. */
  resumen?: string;
  /** Qué pasó si falló. */
  error?: string;
}

/** Tras esto sin respuesta, «pidiendo» se da por cortado y se puede repetir. */
export const IA_CADUCA_MS = 6 * 60_000;

/** El estado que se ve: una petición que se quedó colgada cuenta como error. */
export function iaEstado(
  ia: RevisionIa | undefined,
  now: number,
): IaEstado | null {
  if (!ia) return null;
  if (ia.estado === 'pidiendo' && now - ia.pedido > IA_CADUCA_MS)
    return 'error';
  return ia.estado;
}

/**
 * Lo que el equipo dice de un hallazgo: alguien **lo está mirando** (así
 * nadie lo mira dos veces), ya está **arreglado** o **da igual** (es a
 * propósito). Sin nada: pendiente.
 */
export type HzEstado = 'mirando' | 'arreglado' | 'ignorado';

export const HZ_LABEL: Record<HzEstado, string> = {
  mirando: 'Lo estoy mirando',
  arreglado: 'Arreglado',
  ignorado: 'Da igual, es así',
};

export interface HzMarca {
  s: HzEstado;
  at: number;
  by?: string;
  /**
   * La huella del texto del hallazgo cuando se marcó (`huella`). Si el
   * mismo sitio vuelve a fallar con otra cosa («¿B2?» → «B3?»), el texto
   * cambia y la marca ya no vale: sale otra vez. Sin ella (marcas de antes),
   * vale siempre.
   */
  f?: string;
}

/** Huella corta de un texto (djb2, base 36). */
export function huella(txt: string): string {
  let h = 5381;
  for (let i = 0; i < txt.length; i += 1) {
    h = ((h << 5) + h + txt.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(36);
}

/** La marca del equipo sobre un hallazgo, si sigue valiendo para él. */
export function marcaDe(
  m: Pick<Mapeo, 'hz'>,
  h: Pick<Hallazgo, 'id' | 'txt'>,
): HzMarca | undefined {
  const mk = m.hz[h.id];
  if (!mk) return undefined;
  return !mk.f || mk.f === huella(h.txt) ? mk : undefined;
}

export interface MapeoMeta {
  id: string;
  title: string;
  /** `YYYY-MM-DD`. */
  date?: string;
  place?: string;
  /** El montaje del que es (si no, va suelto). */
  montaje?: string;
  /** La mesa («Allen & Heath SQ-6 + QU-PAC»). */
  mesa?: string;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
  /** Lo que lleva hecho (para la lista, sin abrir los datos). */
  pct?: { n: number; con: number; ok: number; falla: number };
  /** De dónde se importó («2026 - Mapeo Edificio Hucha.md», un enlace…). */
  fuente?: string;
}

export interface Mapeo {
  id: string;
  secciones: Seccion[];
  canales: Canal[];
  estado: Record<string, Marca>;
  notas: Nota[];
  /** Lo que el equipo dice de cada hallazgo (id → marca). */
  hz: Record<string, HzMarca>;
  ia?: RevisionIa;
}

// ─── Lectura de Firebase ─────────────────────────────────────────────────────

const ESTADO_IDS = new Set(['con', 'ok', 'falla']);
const SECCION_KS = new Set(['entradas', 'salidas', 'tabla']);
const NOTA_KS = new Set(['falla', 'cambio', 'nota']);
const NIVELES = new Set(['error', 'aviso', 'duda', 'mejora']);
const HZ_ESTADOS = new Set(['mirando', 'arreglado', 'ignorado']);
const IA_ESTADOS = new Set(['pidiendo', 'listo', 'error']);

/** RTDB devuelve las listas como objetos con claves numéricas. */
function strList(v: unknown): string[] | undefined {
  const list = Array.isArray(v)
    ? v
    : isObj(v)
      ? Object.keys(v)
          .sort((a, b) => Number(a) - Number(b))
          .map((k) => v[k])
      : undefined;
  if (!list) return undefined;
  return list.map((x) => (typeof x === 'string' ? x : ''));
}

function parseHallazgo(id: string, raw: unknown): Hallazgo | null {
  if (!isObj(raw)) return null;
  const txt = str(raw.txt);
  if (!txt) return null;
  const nivel = NIVELES.has(raw.nivel as string)
    ? (raw.nivel as Nivel)
    : 'aviso';
  const canales = (strList(raw.canales) ?? []).filter(Boolean);
  const fixRaw = raw.fix;
  const fix =
    isObj(fixRaw) &&
    str(fixRaw.c) &&
    CAMPOS.some((c) => c.id === fixRaw.campo) &&
    typeof fixRaw.valor === 'string'
      ? {
          c: fixRaw.c as string,
          campo: fixRaw.campo as CampoCanal,
          valor: fixRaw.valor,
        }
      : undefined;
  return {
    id: str(raw.id) ?? id,
    nivel,
    txt,
    canales,
    ...(fix && { fix }),
    src: raw.src === 'app' ? 'app' : 'ia',
  };
}

export function parseMapeo(id: string, raw: unknown): Mapeo {
  const r = isObj(raw) ? raw : {};
  const secciones: Seccion[] = [];
  for (const [sid, v] of Object.entries(isObj(r.sec) ? r.sec : {})) {
    if (!isObj(v)) continue;
    const cols = strList(v.cols);
    secciones.push({
      id: sid,
      t: str(v.t) ?? '',
      k: SECCION_KS.has(v.k as string) ? (v.k as SeccionK) : 'tabla',
      o: num(v.o) ?? 0,
      ...(str(v.banco) && { banco: str(v.banco) }),
      ...(cols && { cols }),
    });
  }
  secciones.sort((a, b) => a.o - b.o);
  const known = new Set(secciones.map((s) => s.id));

  const canales: Canal[] = [];
  for (const [cid, v] of Object.entries(isObj(r.can) ? r.can : {})) {
    if (!isObj(v)) continue;
    const s = str(v.s);
    if (!s || !known.has(s)) continue;
    const vals = strList(v.vals);
    const extra: Record<string, string> = {};
    if (isObj(v.extra)) {
      for (const [k, x] of Object.entries(v.extra)) {
        if (typeof x === 'string' && x.trim()) extra[k] = x.trim();
      }
    }
    canales.push({
      id: cid,
      s,
      o: num(v.o) ?? 0,
      b: num(v.b) ?? 0,
      origen: str(v.origen) ?? '',
      ...(str(v.n) && { n: str(v.n) }),
      ...(str(v.destino) && { destino: str(v.destino) }),
      ...(str(v.manguera) && { manguera: str(v.manguera) }),
      ...(str(v.mesa) && { mesa: str(v.mesa) }),
      ...(str(v.medio) && { medio: str(v.medio) }),
      ...(str(v.dca) && { dca: str(v.dca) }),
      ...(vals && { vals }),
      ...(Object.keys(extra).length && { extra }),
    });
  }
  const sOrder = new Map(secciones.map((s) => [s.id, s.o]));
  canales.sort(
    (a, b) => (sOrder.get(a.s) ?? 0) - (sOrder.get(b.s) ?? 0) || a.o - b.o,
  );

  const estado: Record<string, Marca> = {};
  for (const [cid, v] of Object.entries(isObj(r.est) ? r.est : {})) {
    if (!isObj(v) || !ESTADO_IDS.has(v.s as string)) continue;
    estado[cid] = {
      s: v.s as Marca['s'],
      at: num(v.at) ?? 0,
      ...(str(v.by) && { by: str(v.by) }),
    };
  }

  const notas: Nota[] = [];
  for (const [nid, v] of Object.entries(isObj(r.notas) ? r.notas : {})) {
    if (!isObj(v)) continue;
    const txt = str(v.txt);
    if (!txt) continue;
    notas.push({
      id: nid,
      at: num(v.at) ?? 0,
      txt,
      k: NOTA_KS.has(v.k as string) ? (v.k as NotaK) : 'nota',
      ...(str(v.by) && { by: str(v.by) }),
      ...(str(v.c) && { c: str(v.c) }),
    });
  }
  notas.sort((a, b) => b.at - a.at);

  const hz: Mapeo['hz'] = {};
  for (const [hid, v] of Object.entries(isObj(r.hz) ? r.hz : {})) {
    if (!isObj(v) || !HZ_ESTADOS.has(v.s as string)) continue;
    hz[hid] = {
      s: v.s as HzEstado,
      at: num(v.at) ?? 0,
      ...(str(v.by) && { by: str(v.by) }),
      ...(str(v.f) && { f: str(v.f) }),
    };
  }

  let ia: RevisionIa | undefined;
  if (isObj(r.ia) && (num(r.ia.pedido) || num(r.ia.at))) {
    const items: Hallazgo[] = [];
    const rawItems = Array.isArray(r.ia.items)
      ? r.ia.items.map((x, i) => [String(i), x] as const)
      : isObj(r.ia.items)
        ? Object.entries(r.ia.items)
        : [];
    for (const [k, x] of rawItems) {
      const hz = parseHallazgo(`ia-${k}`, x);
      if (hz) items.push({ ...hz, src: 'ia' });
    }
    const estado2 = IA_ESTADOS.has(r.ia.estado as string)
      ? (r.ia.estado as IaEstado)
      : 'listo';
    ia = {
      estado: estado2,
      pedido: num(r.ia.pedido) ?? num(r.ia.at) ?? 0,
      items,
      ...(num(r.ia.at) && { at: num(r.ia.at) }),
      ...(str(r.ia.by) && { by: str(r.ia.by) }),
      ...(str(r.ia.resumen) && { resumen: str(r.ia.resumen) }),
      ...(str(r.ia.error) && { error: str(r.ia.error) }),
    };
  }

  return { id, secciones, canales, estado, notas, hz, ...(ia && { ia }) };
}

export function parseMeta(id: string, raw: unknown): MapeoMeta | null {
  if (!isObj(raw) || raw.borrado) return null;
  const pct = isObj(raw.pct)
    ? {
        n: num(raw.pct.n) ?? 0,
        con: num(raw.pct.con) ?? 0,
        ok: num(raw.pct.ok) ?? 0,
        falla: num(raw.pct.falla) ?? 0,
      }
    : undefined;
  return {
    id,
    title: str(raw.title) ?? 'Mapeo sin nombre',
    archived: raw.archived === true,
    createdAt: num(raw.createdAt) ?? 0,
    updatedAt: num(raw.updatedAt) ?? 0,
    ...(str(raw.date) && { date: str(raw.date) }),
    ...(str(raw.place) && { place: str(raw.place) }),
    ...(str(raw.montaje) && { montaje: str(raw.montaje) }),
    ...(str(raw.mesa) && { mesa: str(raw.mesa) }),
    ...(str(raw.fuente) && { fuente: str(raw.fuente) }),
    ...(pct && { pct }),
  };
}

/** El índice: los vivos por fecha (los sin fecha al final) y los archivados. */
export function parseIndex(raw: unknown): {
  active: MapeoMeta[];
  archived: MapeoMeta[];
  /** Ids que existen o existieron (borrados incluidos): para la semilla. */
  ids: Set<string>;
} {
  const all: MapeoMeta[] = [];
  const ids = new Set<string>();
  for (const [id, v] of Object.entries(isObj(raw) ? raw : {})) {
    if (isObj(v)) ids.add(id);
    const m = parseMeta(id, v);
    if (m) all.push(m);
  }
  const byDate = (a: MapeoMeta, b: MapeoMeta) =>
    (a.date ?? '9999').localeCompare(b.date ?? '9999') ||
    b.updatedAt - a.updatedAt;
  return {
    active: all.filter((m) => !m.archived).sort(byDate),
    archived: all
      .filter((m) => m.archived)
      .sort((a, b) => b.updatedAt - a.updatedAt),
    ids,
  };
}

// ─── Lo que se entiende de cada canal ────────────────────────────────────────

/** ¿Fila vacía (un hueco libre en la mesa)? */
export const esLibre = (c: Canal): boolean =>
  !c.origen && !c.destino && !c.manguera && !c.mesa && !c.medio && !c.vals;

/**
 * «Unidireccional 2 (Chica 2)» → nombre «Unidireccional 2» y quién
 * «Chica 2». Lo de entre paréntesis suele ser la persona o el detalle.
 */
export function partes(origen: string): { nombre: string; quien?: string } {
  const m = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(origen);
  if (!m || !m[1].trim()) return { nombre: origen };
  return { nombre: m[1].trim(), quien: m[2].trim() };
}

export type Tipo =
  | 'voz'
  | 'bateria'
  | 'ambiente'
  | 'instrumento'
  | 'playback'
  | 'dca'
  | 'pa'
  | 'monitor'
  | 'salida'
  | 'libre'
  | 'otro';

export const TIPO_LABEL: Record<Tipo, string> = {
  voz: 'Voces',
  bateria: 'Batería',
  ambiente: 'Ambientes',
  instrumento: 'Instrumentos',
  playback: 'Música y ordenadores',
  dca: 'DCA',
  pa: 'PA',
  monitor: 'Monitores',
  salida: 'Otras salidas',
  libre: 'Libre',
  otro: 'Otros',
};

const has = (re: RegExp, ...xs: (string | undefined)[]) =>
  xs.some((x) => !!x && re.test(fold(x)));

/** Qué es cada canal, por lo que dice (para su icono y para agrupar). */
export function tipoDe(c: Canal, k: SeccionK = 'entradas'): Tipo {
  if (esLibre(c)) return 'libre';
  if (k === 'salidas') {
    if (has(/\bmtx|main|\bpa\b|altavoces? (main|ymh|yamaha|jbl)/, c.origen))
      return 'pa';
    if (has(/\bmix\b|\bmon|monitor|aux|ampli/, c.origen, c.destino))
      return 'monitor';
    if (has(/altavo/, c.destino)) return 'pa';
    return 'salida';
  }
  if (has(/^dca\b/, c.origen, c.mesa) || fold(c.medio ?? '') === 'dca')
    return 'dca';
  // Primero lo de fuera del paréntesis: «Unidireccional 10 (Piano)» es la
  // voz de quien toca el piano, no el piano.
  const { nombre } = partes(c.origen);
  const t = tipoTexto(nombre);
  return t === 'otro' && nombre !== c.origen ? tipoTexto(c.origen) : t;
}

function tipoTexto(origen: string): Tipo {
  // Una tira de máster en un banco («MTX 1 – Altavoces MAIN»).
  if (has(/^(mtx|matrix|main|master|mix)\b/, origen)) return 'pa';
  if (
    has(
      /bombo|\bcaja\b(?! (de )?inyec)|charles|hi.?hat|\btom\b|^oh\b|overhead|bateria|kick|snare/,
      origen,
    )
  )
    return 'bateria';
  if (has(/ambient|\bamb\b|publico|sala/, origen)) return 'ambiente';
  if (
    has(/musica|ipad|\bpc\b|\bmac\b|portatil|playback|ordenador|video/, origen)
  )
    return 'playback';
  if (
    has(
      /guit|bajo|piano|teclado|organo|sinte|synth|trompeta|trombon|violin|viola|cello|saxo|flauta|clarinete|cajon|percu|conga|bongo|ukelele|bandurria|acordeon|instrumento/,
      origen,
    )
  )
    return 'instrumento';
  if (
    has(
      /unidirec|voz|vox|cantante|coro|presentador|micro|solista|chic[aox]|lector/,
      origen,
    )
  )
    return 'voz';
  return 'otro';
}

/**
 * El dibujo de cada canal, más fino que el `Tipo` (que agrupa): dentro de
 * los instrumentos, la guitarra, el bajo, el teclado…; en las voces, la
 * diadema; en la música, el ordenador. Lo que no se reconoce se queda con
 * el icono de su tipo.
 */
export type Icono =
  | Tipo
  | 'diadema'
  | 'guitarra'
  | 'bajo'
  | 'teclado'
  | 'violin'
  | 'viento'
  | 'percusion'
  | 'ordenador';

export function iconoDe(c: Canal, k: SeccionK = 'entradas'): Icono {
  const tipo = tipoDe(c, k);
  const { nombre } = partes(c.origen);
  // Primero lo de fuera del paréntesis, como en `tipoDe`.
  const es = (re: RegExp) => has(re, nombre) || has(re, c.origen);
  if (tipo === 'instrumento') {
    if (es(/violin|viola|cello|contrabajo/)) return 'violin';
    if (es(/bajo/)) return 'bajo';
    if (es(/guit|ukelele|bandurria/)) return 'guitarra';
    if (es(/piano|teclado|organo|sinte|synth|acordeon/)) return 'teclado';
    if (es(/trompeta|trombon|saxo|flauta|clarinete/)) return 'viento';
    if (es(/cajon|percu|conga|bongo/)) return 'percusion';
    return 'instrumento';
  }
  if (tipo === 'voz' && has(/diadema|headset/, c.medio, c.origen))
    return 'diadema';
  if (tipo === 'playback' && es(/ipad|\bpc\b|\bmac\b|portatil|ordenador/))
    return 'ordenador';
  return tipo;
}

/** ¿Va sin cable (inalámbrico)? */
export const inalambrico = (c: Canal): boolean =>
  has(/inal(ambric)?|wireless|\bink?\d|petaca|diadema/, c.medio, c.origen);

/** Los DCA a los que va: «5 y 6» → [5, 6]. */
export function dcasDe(c: Canal): number[] {
  if (!c.dca) return [];
  return [...new Set((c.dca.match(/\d+/g) ?? []).map(Number))];
}

/** El DCA que es (una tira de DCA: «DCA Bateria» → 1). */
export function dcaMaster(c: Canal): number | undefined {
  const m = /^dca\s*(\d+)/i.exec(c.mesa ?? '');
  if (m) return Number(m[1]);
  if (fold(c.medio ?? '') === 'dca') return dcasDe(c)[0];
  return undefined;
}

/** «F2»: el banco y el número (o solo el número). */
export function faderLabel(c: Canal, sec?: Seccion): string {
  if (!c.n) return '';
  return sec?.banco ? `${sec.banco}${c.n}` : c.n;
}

/** Quita lo que pone en duda un valor (`¿B2?` → `B2`). */
export const sinDuda = (v?: string): string =>
  (v ?? '').replace(/[¿?]/g, '').trim();

/** ¿El valor está por confirmar? (`¿B2?`, `B4?`, `??`, «Revisar…»). */
export const enDuda = (v?: string): boolean =>
  !!v && (/[¿?]/.test(v) || /^revisar\b/i.test(v.trim()));

/**
 * Dónde se enchufa en el escenario: la caja (QU-PAC, Manguera, Manguerini,
 * la propia mesa para los inalámbricos…) y su canal.
 */
export interface Punto {
  /** Para agrupar: `qu-pac`, `manguera`, `mesa`… */
  key: string;
  caja: string;
  canal?: string;
  /** Directo a la mesa (receptores inalámbricos, ordenador…). */
  directo: boolean;
}

export function puntoDe(c: Canal, k: SeccionK = 'entradas'): Punto | null {
  const dest = (c.destino ?? '').trim();
  const mang = sinDuda(c.manguera);
  if (k === 'salidas') {
    // «QU-PAC OUT 3»: sale por la caja; si no, va con un cable desde la mesa.
    const m = /^(.+?)\s+((?:out|salida|aux|mix)\s*\d+.*)$/i.exec(mang);
    if (m) {
      return {
        key: fold(m[1]).replace(/\s+/g, '-'),
        caja: m[1].trim(),
        canal: m[2].trim().toUpperCase(),
        directo: false,
      };
    }
    return {
      key: 'mesa',
      caja: 'Mesa',
      canal: sinDuda(c.mesa) || undefined,
      directo: true,
    };
  }
  if (!dest && !mang) return null;
  if (/^mesa\b/i.test(dest)) {
    // «Mesa #1», «Mesa #10+TLK», «Mesa ST3»: la entrada de la propia mesa.
    const resto = dest.replace(/^mesa\s*/i, '').replace(/^#/, '');
    return {
      key: 'mesa',
      caja: 'Mesa',
      canal: resto || sinDuda(c.mesa) || undefined,
      directo: true,
    };
  }
  const caja = dest || 'Sin caja';
  return {
    key: fold(caja).replace(/\s+/g, '-'),
    caja,
    canal: mang || undefined,
    directo: false,
  };
}

/** Orden natural: A2 < A10, D2 < D10, IP9 < IP13. */
export function natural(a: string, b: string): number {
  return a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });
}

/**
 * El medio de un canal, o el de la fila de arriba si allí pone «2 x …» y
 * aquí nada (en el documento era una celda combinada: «2 x Ambientales
 * Rhode» para OH L y OH R).
 */
export function medioDe(
  m: Pick<Mapeo, 'canales'>,
  c: Canal,
): { medio?: string; compartido: boolean } {
  if (c.medio) return { medio: c.medio, compartido: false };
  const i = m.canales.findIndex((x) => x.id === c.id);
  const prev = i > 0 ? m.canales[i - 1] : undefined;
  if (
    prev &&
    prev.s === c.s &&
    prev.b === c.b &&
    /^\s*([2-9])\s*[x×]\s*/i.test(prev.medio ?? '')
  ) {
    return { medio: prev.medio, compartido: true };
  }
  return { compartido: false };
}

// ─── Estados y progreso ──────────────────────────────────────────────────────

export const estadoDe = (m: Mapeo, cid: string): Estado =>
  m.estado[cid]?.s ?? 'pend';

/** El siguiente al tocar: por conectar → conectado → probado. */
export function siguiente(e: Estado): Estado | null {
  if (e === 'pend') return 'con';
  if (e === 'con') return 'ok';
  return null;
}

/** Las secciones por id. */
export const seccionesPorId = (
  m: Pick<Mapeo, 'secciones'>,
): Map<string, Seccion> => new Map(m.secciones.map((s) => [s.id, s]));

/**
 * Lo que se conecta y se prueba: los canales de entradas y salidas con algo
 * dentro, menos los DCA (son de la mesa, no llevan cable).
 */
export function seguibles(m: Pick<Mapeo, 'secciones' | 'canales'>): Canal[] {
  const sec = seccionesPorId(m);
  return m.canales.filter((c) => {
    const s = sec.get(c.s);
    if (!s || s.k === 'tabla') return false;
    return !esVirtual(c, s.k);
  });
}

/**
 * Una tira que no lleva cable: un DCA, o un máster (MTX) que solo se pone en
 * un fader. No se conecta ni se prueba: se configura en la escena.
 */
export function esVirtual(c: Canal, k: SeccionK): boolean {
  if (esLibre(c)) return true;
  if (k !== 'entradas') return false;
  if (tipoDe(c, k) === 'dca') return true;
  return !c.destino && !sinDuda(c.manguera) && !sinDuda(c.mesa);
}

export interface Progreso {
  n: number;
  /** Conectados o ya probados. */
  con: number;
  ok: number;
  falla: number;
}

export function progreso(m: Mapeo, canales = seguibles(m)): Progreso {
  const p: Progreso = { n: canales.length, con: 0, ok: 0, falla: 0 };
  for (const c of canales) {
    const e = estadoDe(m, c.id);
    if (e === 'con' || e === 'ok') p.con += 1;
    if (e === 'ok') p.ok += 1;
    if (e === 'falla') p.falla += 1;
  }
  return p;
}

// ─── Cambios ─────────────────────────────────────────────────────────────────

const datos = (id: string, path: string[], value: unknown): Change => ({
  scope: 'datos',
  id,
  path,
  value,
});
const lista = (id: string, path: string[], value: unknown): Change => ({
  scope: 'lista',
  id,
  path,
  value,
});

const clean = (o: Raw): Raw =>
  Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) =>
        v !== undefined &&
        v !== '' &&
        !(isObj(v) && Object.keys(v).length === 0),
    ),
  );

export function seccionValue(s: Seccion): Raw {
  return clean({ t: s.t, k: s.k, o: s.o, banco: s.banco, cols: s.cols });
}

/**
 * Una clave que Firebase acepta: sin `.`, `#`, `$`, `[`, `]` ni `/` (una
 * columna nueva «Obs.» o «Pie/Soporte» del documento). Con una clave así,
 * `update()` lanza un error y la cola no se mandaría nunca.
 */
export function claveFirebase(k: string): string {
  return (
    k
      .replace(/\//g, '-')
      .replace(/[.#$[\]]/g, '')
      .trim() || 'Columna'
  );
}

/** Lo mismo, en todo un valor (también lo que ya estaba en la cola). */
export function clavesFirebase(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(clavesFirebase);
  if (!isObj(v)) return v;
  const out: Raw = {};
  for (const [k, x] of Object.entries(v)) {
    let key = claveFirebase(k);
    while (key in out) key = `${key}_`;
    out[key] = clavesFirebase(x);
  }
  return out;
}

export function canalValue(c: Canal): Raw {
  return clean({
    s: c.s,
    o: c.o,
    b: c.b,
    n: c.n,
    origen: c.origen,
    destino: c.destino,
    manguera: c.manguera,
    mesa: c.mesa,
    medio: c.medio,
    dca: c.dca,
    vals: c.vals,
    extra: c.extra && (clavesFirebase(c.extra) as Raw),
  });
}

export function metaValue(meta: Omit<MapeoMeta, 'id'>): Raw {
  return clean({
    title: meta.title,
    date: meta.date,
    place: meta.place,
    montaje: meta.montaje,
    mesa: meta.mesa,
    fuente: meta.fuente,
    archived: meta.archived,
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt,
  });
}

/** El contenido (secciones y canales) de un mapeo, como se guarda. */
export interface Contenido {
  secciones: Seccion[];
  canales: Canal[];
}

/** Crear un mapeo: su ficha y su contenido. */
export function crearMapeo(meta: MapeoMeta, doc: Contenido): Change[] {
  const { id, ...rest } = meta;
  return [
    lista(id, [], metaValue(rest)),
    datos(
      id,
      ['sec'],
      Object.fromEntries(doc.secciones.map((s) => [s.id, seccionValue(s)])),
    ),
    datos(
      id,
      ['can'],
      Object.fromEntries(doc.canales.map((c) => [c.id, canalValue(c)])),
    ),
  ];
}

/**
 * Cambiar el contenido por uno nuevo (volver a importar) **sin perder lo
 * marcado**: el estado de un canal pasa al nuevo que sea «el mismo» (misma
 * sección y mismo origen, o mismo número y canal de mesa). Las notas de un
 * canal que ya no está se quedan, sueltas.
 */
export function reemplazarContenido(
  id: string,
  m: Mapeo,
  doc: Contenido,
): Change[] {
  const secT = new Map(m.secciones.map((s) => [s.id, fold(s.t)]));
  const newSecT = new Map(doc.secciones.map((s) => [s.id, fold(s.t)]));
  const key1 = (secT2: Map<string, string>, c: Canal) =>
    `${secT2.get(c.s)}|${fold(c.origen)}`;
  const key2 = (secT2: Map<string, string>, c: Canal) =>
    `${secT2.get(c.s)}|${c.n ?? ''}|${fold(sinDuda(c.mesa))}`;
  /** Canal viejo → el nuevo que es «el mismo». */
  const nuevoDe = new Map<string, string>();
  const casados = new Set<string>();
  // Cada uno con uno solo, de lo más seguro a lo menos: dos que se llaman
  // igual («Coro» y «Coro») se distinguen por su canal de mesa.
  for (const key of [
    (t: Map<string, string>, c: Canal) =>
      c.origen && `${key1(t, c)}|${fold(sinDuda(c.mesa))}`,
    (t: Map<string, string>, c: Canal) => c.origen && key1(t, c),
    key2,
  ]) {
    const viejos = new Map<string, string[]>();
    for (const c of m.canales) {
      const k = key(secT, c);
      if (!k || esLibre(c) || nuevoDe.has(c.id)) continue;
      viejos.set(k, [...(viejos.get(k) ?? []), c.id]);
    }
    for (const c of doc.canales) {
      if (esLibre(c) || casados.has(c.id)) continue;
      const prev = viejos.get(key(newSecT, c))?.shift();
      if (!prev) continue;
      nuevoDe.set(prev, c.id);
      casados.add(c.id);
    }
  }
  const est: Raw = {};
  for (const [prev, id2] of nuevoDe) {
    const mk = m.estado[prev];
    if (mk) est[id2] = clean({ s: mk.s, at: mk.at, by: mk.by });
  }
  // Los ids son de la posición (`s1c19`): si se mete una fila, el s1c19 de
  // antes es otro canal. Las notas siguen a su canal (o se quedan sueltas)
  // y las marcas de lo que no cuadra que hablan de un canal, también.
  const extra: Change[] = [];
  for (const n of m.notas) {
    if (!n.c) continue;
    const to = nuevoDe.get(n.c) ?? null;
    if (to !== n.c) extra.push(datos(id, ['notas', n.id, 'c'], to));
  }
  const ids = new Set(m.canales.map((c) => c.id));
  const hz: Raw = {};
  for (const [hid, mk] of Object.entries(m.hz)) {
    let ok = true;
    const nuevo = hid.replace(/[A-Za-z0-9_-]+/g, (tok) => {
      if (!ids.has(tok)) return tok;
      const to = nuevoDe.get(tok);
      if (!to) ok = false;
      return to ?? tok;
    });
    if (ok) hz[nuevo] = clean({ s: mk.s, at: mk.at, by: mk.by, f: mk.f });
  }
  return [
    datos(
      id,
      ['sec'],
      Object.fromEntries(doc.secciones.map((s) => [s.id, seccionValue(s)])),
    ),
    datos(
      id,
      ['can'],
      Object.fromEntries(doc.canales.map((c) => [c.id, canalValue(c)])),
    ),
    datos(id, ['est'], Object.keys(est).length ? est : null),
    datos(id, ['hz'], Object.keys(hz).length ? hz : null),
    // Lo de la IA hablaba del contenido de antes: se vuelve a pedir.
    datos(id, ['ia'], null),
    ...extra,
  ];
}

export function marcar(
  id: string,
  cid: string,
  s: Estado,
  at: number,
  by?: string,
): Change {
  return datos(id, ['est', cid], s === 'pend' ? null : clean({ s, at, by }));
}

export function marcarVarios(
  id: string,
  cids: string[],
  s: Estado,
  at: number,
  by?: string,
): Change[] {
  return cids.map((cid) => marcar(id, cid, s, at, by));
}

export function ponerCanal(id: string, c: Canal): Change {
  return datos(id, ['can', c.id], canalValue(c));
}

/**
 * Cambiar un canal campo a campo: si dos personas cambian a la vez campos
 * distintos del mismo canal (una el micro, otra el DCA), no se pisan.
 */
export function cambiarCanal(id: string, prev: Canal, next: Canal): Change[] {
  const a = canalValue(prev);
  const b = canalValue(next);
  const out: Change[] = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (k === 'extra') continue;
    if (JSON.stringify(a[k]) !== JSON.stringify(b[k]))
      out.push(datos(id, ['can', next.id, k], b[k] ?? null));
  }
  const ea = (a.extra ?? {}) as Raw;
  const eb = (b.extra ?? {}) as Raw;
  for (const k of new Set([...Object.keys(ea), ...Object.keys(eb)])) {
    if (ea[k] !== eb[k])
      out.push(datos(id, ['can', next.id, 'extra', k], eb[k] ?? null));
  }
  return out;
}

export function ponerSeccion(id: string, s: Seccion): Change {
  return datos(id, ['sec', s.id], seccionValue(s));
}

/** Una fila nueva al final de una sección (en su último bloque). */
export function filaNueva(m: Contenido, sid: string, now: number): Canal {
  const de = m.canales.filter((c) => c.s === sid);
  const sec = m.secciones.find((s) => s.id === sid);
  const ultimo = de.reduce<Canal | undefined>(
    (a, c) => (!a || c.o > a.o ? c : a),
    undefined,
  );
  return {
    id: `${sid}n${now.toString(36)}`,
    s: sid,
    o: (ultimo?.o ?? 0) + 1,
    b: ultimo?.b ?? 0,
    origen: '',
    ...(sec?.k === 'tabla' && { vals: (sec.cols ?? ['']).map(() => '') }),
  };
}

export function quitarCanal(id: string, cid: string): Change[] {
  return [datos(id, ['can', cid], null), datos(id, ['est', cid], null)];
}

export function ponerNota(id: string, n: Nota): Change {
  const { id: nid, ...rest } = n;
  return datos(id, ['notas', nid], clean(rest as unknown as Raw));
}

export function quitarNota(id: string, nid: string): Change {
  return datos(id, ['notas', nid], null);
}

/** Marcar un hallazgo (lo estoy mirando, arreglado, da igual; `null`: pendiente). */
export function marcarHallazgo(
  id: string,
  hid: string,
  s: HzEstado | null,
  at: number,
  by?: string,
  /** El texto del hallazgo (para su huella, `HzMarca.f`). */
  txt?: string,
): Change {
  return datos(
    id,
    ['hz', hid],
    s === null ? null : clean({ s, at, by, f: txt ? huella(txt) : undefined }),
  );
}

/** Pedir la revisión con IA: todos ven que se está mirando. */
export function pedirIa(id: string, at: number, by?: string): Change[] {
  return [
    datos(id, ['ia', 'estado'], 'pidiendo'),
    datos(id, ['ia', 'pedido'], at),
    datos(id, ['ia', 'by'], by ?? null),
    datos(id, ['ia', 'error'], null),
  ];
}

/** La llamada a la IA falló (sin red, la función sin desplegar…). */
export function iaFallo(id: string, error: string): Change[] {
  return [
    datos(id, ['ia', 'estado'], 'error'),
    datos(id, ['ia', 'error'], error),
  ];
}

export function ponerIa(id: string, ia: RevisionIa | null): Change {
  if (!ia) return datos(id, ['ia'], null);
  return datos(id, ['ia'], {
    ...clean({
      estado: ia.estado,
      pedido: ia.pedido,
      at: ia.at,
      by: ia.by,
      resumen: ia.resumen,
      error: ia.error,
    }),
    items: ia.items.map((h) =>
      clean({
        id: h.id,
        nivel: h.nivel,
        txt: h.txt,
        canales: h.canales.length ? h.canales : undefined,
        fix: h.fix,
      }),
    ),
  });
}

export function cambiarMeta(
  id: string,
  patch: Partial<Omit<MapeoMeta, 'id' | 'pct'>> & Record<string, unknown>,
): Change[] {
  return Object.entries(patch).map(([k, v]) =>
    lista(id, [k], v === undefined || v === '' ? null : v),
  );
}

/**
 * Borrar: se va el contenido y en el índice queda la marca `borrado` (así la
 * semilla de Villancicos no lo vuelve a crear).
 */
export function borrarMapeo(id: string, at: number): Change[] {
  return [lista(id, [], { borrado: at }), datos(id, [], null)];
}

/** Un mapeo nuevo igual que otro (otro año), sin marcas ni notas. */
export function copiarContenido(m: Mapeo): Contenido {
  return {
    secciones: m.secciones.map((s) => ({ ...s })),
    canales: m.canales.map((c) => ({ ...c })),
  };
}

// ─── Textos ──────────────────────────────────────────────────────────────────

export function progresoLabel(p: Progreso): string {
  if (!p.n) return 'Sin canales';
  if (p.ok === p.n) return 'Todo probado';
  const partes2 = [`${p.con} de ${p.n} conectados`, `${p.ok} probados`];
  if (p.falla) partes2.push(p.falla === 1 ? '1 falla' : `${p.falla} fallan`);
  return partes2.join(' · ');
}

export const nuevoId = (now: number) => newId(now);

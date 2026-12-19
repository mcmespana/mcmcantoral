/**
 * Revisión automática de un mapeo (`14-mapeo-de-direcciones.md` §4): lo
 * que se puede ver sin IA porque las tablas son casi siempre las mismas.
 *
 * - **Error**: dos canales distintos en el mismo canal de la mesa (IP22), en
 *   la misma toma física de la mesa (#12) o en el mismo canal de una caja
 *   (QU-PAC · D2); dos salidas al mismo sitio.
 * - **Aviso**: lo que seguramente está mal: «IP39-4o» con una letra o, un
 *   choque que sale de suponer el patch de fábrica, un canal sin micro,
 *   «MTX 2» que dice «MTX1»,
 *   un tom sin DCA cuando el resto de la batería va al 1, un canal de una
 *   caja con la letra de otra…
 * - **Duda**: lo que el propio documento deja en duda (`¿B2?`, `??`,
 *   «Revisar input mesa libre», un «.» de relleno), o una toma física
 *   («#21») sin el canal al que va.
 *
 * En la columna de la mesa, **«#N» es la toma física** (el conector de la
 * mesa donde se enchufa) e **«IPN» el canal digital** (input processing) al
 * que se patchea: «#12 - IP29» = se enchufa en la 12 y suena en el IP29.
 * Sin una de las dos se supone el patch de fábrica (toma N → IPN), y lo que
 * sale de suponerlo es aviso, no error. Lo que llega por QU-PAC (o por otra
 * caja digital) no ocupa tomas de la mesa.
 *
 * Cada hallazgo lleva sus canales (para ir a ellos) y, si se puede, un
 * arreglo de un toque. Lógica PURA: `__tests__/mapeoRevisar.test.ts`.
 */
import {
  dcaMaster,
  dcasDe,
  enDuda,
  esLibre,
  faderLabel,
  medioDe,
  fold,
  marcaDe,
  partes,
  puntoDe,
  seccionesPorId,
  sinDuda,
  tipoDe,
  TIPO_LABEL,
  campoLabel,
  type CampoCanal,
  type Canal,
  type Hallazgo,
  type Mapeo,
  type Seccion,
  type Tipo,
} from './model';

type Contenido = Pick<Mapeo, 'secciones' | 'canales'>;

/** Cómo se nombra un canal en un hallazgo: «F2 «Unidireccional 2»». */
export function nombreCanal(c: Canal, sec?: Seccion): string {
  const f = faderLabel(c, sec);
  const name = partes(c.origen).nombre || c.origen || 'sin nombre';
  const quien = partes(c.origen).quien;
  const full = quien ? `${name} (${quien})` : name;
  return f ? `${f} «${full}»` : `«${full}»`;
}

/**
 * El canal de la mesa, en limpio para comparar: «IP 22» → IP22, «IP39-4o» →
 * IP39 e IP40, «#12 - IP29» → IP29 (la «#12» es la toma física). Solo «#21»
 * → IP21 supuesto (`guess`: el patch de fábrica, toma 21 → IP21).
 */
export function entradasMesa(raw?: string): { keys: string[]; guess: boolean } {
  const v = sinDuda(raw).toUpperCase().replace(/\s+/g, '');
  if (!v || /^DCA/.test(v)) return { keys: [], guess: false };
  const fixed = v.replace(/(\d)O\b/g, '$10').replace(/(\d)O(\d)/g, '$10$2');
  const hash = /^#(\d+)$/.exec(fixed);
  if (hash) return { keys: [`IP${Number(hash[1])}`], guess: true };
  // «#12-IP29», «#23IP19»: la toma delante, el canal es lo de después.
  const sinToma = fixed.replace(/^#\d+[-–—/:]*/, '');
  const rango = /^([A-Z]+)(\d+)-(?:[A-Z]+)?(\d+)$/.exec(sinToma);
  if (rango) {
    const [, p, a, b] = rango;
    const lo = Number(a);
    const hi = Number(b);
    if (hi > lo && hi - lo < 8) {
      return {
        keys: Array.from({ length: hi - lo + 1 }, (_, i) => `${p}${lo + i}`),
        guess: false,
      };
    }
  }
  const m = /^([A-Z]+)(\d+)$/.exec(sinToma);
  if (m) return { keys: [`${m[1]}${Number(m[2])}`], guess: false };
  return { keys: [sinToma], guess: false };
}

/** ¿Llega por una caja digital (QU-PAC, dSnake…)? No ocupa tomas de la mesa. */
const porCajaDigital = (c: Canal): boolean =>
  /qu-?pac|dsnake|d-snake|dx ?\d|ar\d{4}|digital/.test(fold(c.destino ?? ''));

/**
 * La toma física de la mesa donde se enchufa: «#12» en la columna de la mesa
 * («#12 - IP29») o en el destino («Mesa #9», «Mesa #10+TLK»). Sin ella, en
 * lo que llega a la propia mesa, la del patch de fábrica (IP12 → toma 12,
 * `guess`). Las estéreo («ST3») y los rangos («IP39-40») no cuentan.
 */
export function tomaMesa(c: Canal): { toma: number; guess: boolean } | null {
  const mesa = sinDuda(c.mesa).replace(/\s+/g, '');
  const enMesa = /^#(\d+)/.exec(mesa);
  if (enMesa) return { toma: Number(enMesa[1]), guess: false };
  const enDestino = /^mesa\s*#\s*(\d+)/i.exec((c.destino ?? '').trim());
  if (enDestino) return { toma: Number(enDestino[1]), guess: false };
  if (porCajaDigital(c)) return null;
  const ip = /^IP(\d+)$/i.exec(mesa.replace(/(\d)[oO]\b/g, '$10'));
  if (ip) return { toma: Number(ip[1]), guess: true };
  return null;
}

const hid = (...xs: string[]) => xs.join(':').replace(/[.#$/[\]\s]/g, '_');

export function revisar(m: Contenido): Hallazgo[] {
  const out: Hallazgo[] = [];
  const sec = seccionesPorId(m);
  const vivos = m.canales.filter((c) => !esLibre(c));
  const de = (k: Seccion['k']) => vivos.filter((c) => sec.get(c.s)?.k === k);
  const entradas = de('entradas');
  const salidas = de('salidas');
  const name = (c: Canal) => nombreCanal(c, sec.get(c.s));
  const tipo = (c: Canal): Tipo => tipoDe(c, sec.get(c.s)?.k);

  // ── Entradas de mesa repetidas ────────────────────────────────────────────
  const porEntrada = new Map<string, { c: Canal; guess: boolean }[]>();
  for (const c of entradas) {
    if (tipo(c) === 'dca') continue;
    const { keys, guess } = entradasMesa(c.mesa);
    for (const k of keys) {
      const list = porEntrada.get(k) ?? [];
      list.push({ c, guess });
      porEntrada.set(k, list);
    }
  }
  for (const [k, list] of porEntrada) {
    if (list.length < 2) continue;
    const distintos = new Set(list.map((x) => fold(x.c.origen)));
    if (distintos.size < 2) {
      out.push({
        id: hid('rep-mesa', k),
        nivel: 'aviso',
        txt: `${name(list[0].c)} sale ${list.length} veces en la entrada ${k} de la mesa. Si es a propósito (en dos bancos), perfecto.`,
        canales: list.map((x) => x.c.id),
        src: 'app',
      });
      continue;
    }
    const guess = list.some((x) => x.guess);
    out.push({
      id: hid('dup-mesa', k),
      nivel: guess ? 'aviso' : 'error',
      txt: `La entrada ${k} de la mesa está en ${list.length} canales: ${list
        .map((x) => `${name(x.c)} (${x.c.mesa})`)
        .join(
          ', ',
        )}.${guess ? ' Con el patch de fábrica (toma N → IPN), chocan.' : ''}`,
      canales: list.map((x) => x.c.id),
      src: 'app',
    });
  }

  // ── Tomas físicas de la mesa repetidas ────────────────────────────────────
  const porToma = new Map<number, { c: Canal; guess: boolean }[]>();
  for (const c of entradas) {
    if (tipo(c) === 'dca') continue;
    const t = tomaMesa(c);
    if (!t) continue;
    porToma.set(t.toma, [
      ...(porToma.get(t.toma) ?? []),
      { c, guess: t.guess },
    ]);
  }
  for (const [t, list] of porToma) {
    // El mismo canal en dos bancos (Presentador en F24 y E21) no choca.
    if (new Set(list.map((x) => fold(x.c.origen))).size < 2) continue;
    const supuestos = list.filter((x) => x.guess);
    out.push({
      id: hid('dup-toma', String(t)),
      nivel: supuestos.length ? 'aviso' : 'error',
      txt: `La toma física #${t} de la mesa está en ${list.length} canales: ${list
        .map((x) => `${name(x.c)} (${x.c.mesa ?? x.c.destino})`)
        .join(', ')}.${
        supuestos.length
          ? ` ${supuestos.map((x) => name(x.c)).join(', ')} no dice${supuestos.length > 1 ? 'n' : ''} su toma: si se enchufa${supuestos.length > 1 ? 'n' : ''} en la ${t}, chocan. Pon «#toma - IP».`
          : ''
      }`,
      canales: list.map((x) => x.c.id),
      src: 'app',
    });
  }

  // ── Canales de caja repetidos ─────────────────────────────────────────────
  const porPunto = new Map<string, Canal[]>();
  for (const c of [...entradas, ...salidas]) {
    const p = puntoDe(c, sec.get(c.s)?.k);
    if (!p || p.directo || !p.canal) continue;
    const k = `${sec.get(c.s)?.k}|${p.key}|${fold(p.canal).replace(/\s+/g, '')}`;
    porPunto.set(k, [...(porPunto.get(k) ?? []), c]);
  }
  for (const [k, list] of porPunto) {
    if (list.length < 2) continue;
    const p = puntoDe(list[0], sec.get(list[0].s)?.k);
    out.push({
      id: hid('dup-caja', k),
      nivel: 'error',
      txt: `${p?.caja} · ${p?.canal} está en ${list.length} canales: ${list
        .map(name)
        .join(', ')}.`,
      canales: list.map((c) => c.id),
      src: 'app',
    });
  }

  // ── Salidas repetidas ─────────────────────────────────────────────────────
  const porSalida = new Map<string, Canal[]>();
  for (const c of salidas) {
    const k = sinDuda(c.mesa).toUpperCase().replace(/\s+/g, '');
    if (!k) continue;
    porSalida.set(k, [...(porSalida.get(k) ?? []), c]);
  }
  for (const [k, list] of porSalida) {
    if (list.length < 2) continue;
    out.push({
      id: hid('dup-out', k),
      nivel: 'error',
      txt: `La salida ${list[0].mesa} de la mesa está en ${list.length} sitios: ${list
        .map((c) => `«${c.origen}»`)
        .join(', ')}.`,
      canales: list.map((c) => c.id),
      src: 'app',
    });
  }

  // ── Dudas del propio documento ────────────────────────────────────────────
  const CAMPOS_DUDA: CampoCanal[] = [
    'destino',
    'manguera',
    'mesa',
    'medio',
    'dca',
  ];
  for (const c of vivos) {
    for (const campo of CAMPOS_DUDA) {
      const v = c[campo];
      if (!v) continue;
      if (enDuda(v)) {
        out.push({
          id: hid('duda', c.id, campo),
          nivel: 'duda',
          txt: `${name(c)}: ${campoLabel(campo).toLowerCase()} «${v}» está por confirmar.`,
          canales: [c.id],
          ...(campo !== 'medio' &&
            sinDuda(v) &&
            !/revisar/i.test(v) && {
              fix: { c: c.id, campo, valor: sinDuda(v) },
            }),
          src: 'app',
        });
      } else if (/^[.,;_]+$/.test(v)) {
        out.push({
          id: hid('relleno', c.id, campo),
          nivel: 'duda',
          txt: `${name(c)}: ${campoLabel(campo).toLowerCase()} lleva «${v}», sin rellenar.`,
          canales: [c.id],
          fix: { c: c.id, campo, valor: '' },
          src: 'app',
        });
      }
    }
  }

  // ── Toma física sin canal («#21» a secas) ─────────────────────────────────
  // «#21» es dónde se enchufa, no el canal: sin patch, sonaría en el IP21.
  const conIp = entradas.filter((c) => /IP\s*\d/i.test(c.mesa ?? '')).length;
  for (const c of entradas) {
    const v = c.mesa ?? '';
    const hash = /^#\s*(\d+)$/.exec(v);
    if (hash && conIp > 0) {
      out.push({
        id: hid('hash', c.id),
        nivel: 'duda',
        txt: `${name(c)}: «${v}» es la toma física, pero no dice a qué IP va. Con el patch de fábrica sería el IP${hash[1]}.`,
        canales: [c.id],
        fix: { c: c.id, campo: 'mesa', valor: `#${hash[1]} - IP${hash[1]}` },
        src: 'app',
      });
    }
  }
  for (const c of vivos) {
    for (const campo of ['mesa', 'manguera'] as const) {
      const v = c[campo];
      if (!v || !/\d[oO](\b|\d)/.test(v)) continue;
      const bueno = v.replace(/(\d)[oO](?=\b|\d)/g, '$10');
      out.push({
        id: hid('letra-o', c.id, campo),
        nivel: 'aviso',
        txt: `${name(c)}: «${v}» lleva una letra o donde va un cero (${bueno}).`,
        canales: [c.id],
        fix: { c: c.id, campo, valor: bueno },
        src: 'app',
      });
    }
  }

  // ── Canal en uso sin micro ni medio ───────────────────────────────────────
  for (const c of entradas) {
    if (tipo(c) === 'dca' || medioDe(m, c).medio) continue;
    if (!c.mesa && !c.manguera) continue;
    out.push({
      id: hid('sin-medio', c.id),
      nivel: 'aviso',
      txt: `${name(c)} no dice con qué micro o cable entra.`,
      canales: [c.id],
      src: 'app',
    });
  }

  // ── Va a la mesa pero lleva canal de manguera ─────────────────────────────
  for (const c of entradas) {
    const p = puntoDe(c);
    if (p?.directo && sinDuda(c.manguera)) {
      out.push({
        id: hid('mesa-manguera', c.id),
        nivel: 'aviso',
        txt: `${name(c)} va directo a la mesa pero tiene canal de manguera «${c.manguera}»: ¿va por la manguera o a la mesa?`,
        canales: [c.id],
        src: 'app',
      });
    }
  }

  // ── La letra de canal de cada caja ────────────────────────────────────────
  const letras = new Map<string, Map<string, Canal[]>>();
  for (const c of entradas) {
    const p = puntoDe(c);
    if (!p || p.directo || !p.canal) continue;
    const letra = /^([a-z]+)\d/i.exec(p.canal)?.[1]?.toUpperCase();
    if (!letra) continue;
    const m2 = letras.get(p.key) ?? new Map<string, Canal[]>();
    m2.set(letra, [...(m2.get(letra) ?? []), c]);
    letras.set(p.key, m2);
  }
  for (const m2 of letras.values()) {
    if (m2.size < 2) continue;
    const orden = [...m2.entries()].sort((a, b) => b[1].length - a[1].length);
    const [mayor, ...resto] = orden;
    if (mayor[1].length < 2) continue;
    for (const [letra, list] of resto) {
      const p = puntoDe(list[0]);
      out.push({
        id: hid('letra-caja', p?.key ?? '', letra),
        nivel: 'aviso',
        txt: `En ${p?.caja} casi todo va por la ${mayor[0]} (${mayor[1]
          .map((c) => sinDuda(c.manguera))
          .join(', ')}), pero ${list.map(name).join(', ')} va por la ${letra}.`,
        canales: list.map((c) => c.id),
        src: 'app',
      });
    }
  }

  // ── Números que no cuadran dentro de una fila (MTX 2 … MTX1) ──────────────
  for (const c of vivos) {
    const campos = [c.origen, c.destino, c.mesa, c.manguera, c.medio];
    for (const pre of ['MTX', 'MIX', 'AUX', 'DCA', 'MON']) {
      const re = new RegExp(`\\b${pre}\\s*(\\d+)`, 'gi');
      const enOrigen = [...(c.origen.matchAll(re) ?? [])].map((x) => x[1]);
      if (enOrigen.length !== 1) continue;
      const otros = campos
        .slice(1)
        .flatMap((v) => [...(v ?? '').matchAll(re)].map((x) => x[1]));
      const malos = otros.filter((x) => x !== enOrigen[0]);
      if (malos.length) {
        out.push({
          id: hid('num', c.id, pre),
          nivel: 'aviso',
          txt: `«${c.origen}» dice ${pre} ${enOrigen[0]}, pero en la misma fila pone ${pre}${malos[0]}.`,
          canales: [c.id],
          src: 'app',
        });
      }
    }
  }

  // ── Canales de un grupo sin DCA, cuando el resto sí lo lleva ──────────────
  const porTipo = new Map<Tipo, Canal[]>();
  for (const c of entradas) {
    const t = tipo(c);
    if (t === 'dca' || t === 'otro') continue;
    porTipo.set(t, [...(porTipo.get(t) ?? []), c]);
  }
  for (const [t, list] of porTipo) {
    const con = list.filter((c) => dcasDe(c).length);
    const sin = list.filter((c) => !dcasDe(c).length);
    if (!sin.length || con.length < sin.length || con.length < 2) continue;
    const cuenta = new Map<number, number>();
    for (const c of con) {
      for (const d of dcasDe(c)) cuenta.set(d, (cuenta.get(d) ?? 0) + 1);
    }
    const [dca] = [...cuenta.entries()].sort((a, b) => b[1] - a[1])[0];
    out.push({
      id: hid('sin-dca', t, ...sin.map((c) => c.id)),
      nivel: 'aviso',
      txt: `${sin.map(name).join(', ')} sin DCA; el resto de ${TIPO_LABEL[t].toLowerCase()} va al DCA ${dca}.`,
      canales: sin.map((c) => c.id),
      ...(sin.length === 1 && {
        fix: { c: sin[0].id, campo: 'dca' as const, valor: String(dca) },
      }),
      src: 'app',
    });
  }

  // ── DCA que no está en la tabla de DCA ────────────────────────────────────
  const tablaDca = m.secciones.find(
    (s) => s.k === 'tabla' && /^dca/i.test(s.cols?.[0] ?? s.t),
  );
  if (tablaDca) {
    const colN = (tablaDca.cols ?? []).findIndex((h) =>
      /^n[ºo°]?\.?$/i.test(h.trim()),
    );
    const definidos = new Set<number>();
    for (const c of m.canales.filter((x) => x.s === tablaDca.id)) {
      const v = c.vals?.[colN >= 0 ? colN : 1];
      if (v && /^\d+$/.test(v.trim())) definidos.add(Number(v));
    }
    if (definidos.size) {
      for (const c of entradas) {
        const malos = dcasDe(c).filter((d) => !definidos.has(d));
        const master = dcaMaster(c);
        if (master !== undefined && !definidos.has(master)) malos.push(master);
        if (!malos.length) continue;
        out.push({
          id: hid('dca-nodef', c.id),
          nivel: 'aviso',
          txt: `${name(c)} va al DCA ${malos.join(' y ')}, que no está en la tabla de DCA.`,
          canales: [c.id],
          src: 'app',
        });
      }
    }
  }

  // ── Números de fader repetidos o saltados en un banco ─────────────────────
  for (const s of m.secciones.filter((x) => x.k === 'entradas')) {
    const filas = m.canales.filter((c) => c.s === s.id && c.n);
    const vistos = new Map<string, Canal[]>();
    for (const c of filas) {
      vistos.set(c.n as string, [...(vistos.get(c.n as string) ?? []), c]);
    }
    for (const [n, list] of vistos) {
      if (list.length < 2) continue;
      out.push({
        id: hid('fader-rep', s.id, n),
        nivel: 'aviso',
        txt: `En «${s.t}» el fader ${n} sale ${list.length} veces.`,
        canales: list.map((c) => c.id),
        src: 'app',
      });
    }
  }

  const orden = { error: 0, aviso: 1, duda: 2, mejora: 3 } as const;
  return out.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
}

/**
 * Los hallazgos que siguen a la vista: los de la app y los de la IA, sin los
 * arreglados ni los que «dan igual». Los que alguien está mirando, sí.
 */
export function pendientes(m: Mapeo, todos = revisar(m)): Hallazgo[] {
  const hecho = (h: Hallazgo) => {
    const s = marcaDe(m, h)?.s;
    return s === 'arreglado' || s === 'ignorado';
  };
  return [...todos, ...iaNuevos(m, todos)].filter((h) => !hecho(h));
}

/**
 * Lo de la IA que no repite la revisión de la app: solo se quita lo que
 * trae **el mismo arreglo** (mismo canal, campo y valor). Dos avisos del
 * mismo canal sin arreglo pueden ser cosas distintas: salen los dos.
 */
export function iaNuevos(m: Mapeo, todos = revisar(m)): Hallazgo[] {
  const mismoFix = (a: Hallazgo, b: Hallazgo) =>
    !!a.fix &&
    !!b.fix &&
    a.fix.c === b.fix.c &&
    a.fix.campo === b.fix.campo &&
    a.fix.valor === b.fix.valor;
  return (m.ia?.items ?? []).filter((h) => !todos.some((x) => mismoFix(h, x)));
}

/** Los hallazgos de un canal. */
export function deCanal(hs: Hallazgo[], cid: string): Hallazgo[] {
  return hs.filter((h) => h.canales.includes(cid));
}

/**
 * El mapeo en texto, compacto, para la IA: una línea por canal con su id
 * (para que pueda señalarlo) y los hallazgos que ya se saben.
 */
export function paraIa(m: Contenido, ya: Hallazgo[]): string {
  const sec = seccionesPorId(m);
  const lineas: string[] = [];
  for (const s of m.secciones) {
    lineas.push(`## ${s.t} [${s.k}${s.banco ? `, banco ${s.banco}` : ''}]`);
    if (s.k === 'tabla') lineas.push(`(${(s.cols ?? []).join(' | ')})`);
    let b = -1;
    for (const c of m.canales.filter((x) => x.s === s.id)) {
      if (c.b !== b && b !== -1) lineas.push('—');
      b = c.b;
      if (s.k === 'tabla') {
        lineas.push(`${c.id}: ${(c.vals ?? []).join(' | ')}`);
        continue;
      }
      const campos = [
        c.n && `#${c.n}`,
        c.origen && `origen=${c.origen}`,
        c.destino && `destino=${c.destino}`,
        c.manguera && `manguera=${c.manguera}`,
        c.mesa && `mesa=${c.mesa}`,
        c.medio && `medio=${c.medio}`,
        c.dca && `dca=${c.dca}`,
        ...Object.entries(c.extra ?? {}).map(([k, v]) => `${k}=${v}`),
      ].filter(Boolean);
      lineas.push(
        `${c.id}: ${campos.length ? campos.join('; ') : '(libre)'} [${tipoDe(c, sec.get(c.s)?.k)}]`,
      );
    }
  }
  if (ya.length) {
    lineas.push('', '## Ya detectado por la app (no lo repitas)');
    for (const h of ya) lineas.push(`- ${h.txt}`);
  }
  return lineas.join('\n');
}

/**
 * Los arreglos que se pueden aplicar ya: el canal existe, el valor cambia y
 * no hay dos para el mismo campo del mismo canal (gana el primero).
 */
export function arreglosAplicables(
  hs: Hallazgo[],
  canales: Map<string, Canal>,
): Hallazgo[] {
  const vistos = new Set<string>();
  return hs.filter((x) => {
    if (!x.fix) return false;
    const c = canales.get(x.fix.c);
    if (!c || (c[x.fix.campo] ?? '') === x.fix.valor) return false;
    const k = `${x.fix.c}|${x.fix.campo}`;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

/**
 * Modelo del mapeo de direcciones (`services/mapeo/model.ts`) y el
 * material que pide (`material.ts`).
 */
import { leerMapeo } from '@/services/mapeo/importar';
import { HUCHA_2026_MD } from '@/services/mapeo/hucha2026';
import {
  crearMapeo,
  dcasDe,
  esVirtual,
  faderLabel,
  iconoDe,
  inalambrico,
  marcar,
  medioDe,
  parseIndex,
  parseMapeo,
  partes,
  progreso,
  puntoDe,
  reemplazarContenido,
  seguibles,
  setIn,
  siguiente,
  tipoDe,
  borrarMapeo,
  type Change,
  type Mapeo,
} from '@/services/mapeo/model';
import {
  material,
  piezasDeMedio,
  palabrasBusqueda,
} from '@/services/mapeo/material';

const b = leerMapeo(HUCHA_2026_MD);

/** Aplicar cambios como haría Firebase (`tecnica/mapeos`). */
function aplicar(raw: unknown, changes: Change[]): Record<string, unknown> {
  let out = raw;
  for (const c of changes)
    out = setIn(out, [c.scope, c.id, ...c.path], c.value);
  return (out ?? {}) as Record<string, unknown>;
}
const doc = (raw: Record<string, unknown>, id: string): Mapeo =>
  parseMapeo(id, (raw.datos as Record<string, unknown>)?.[id]);

const meta = {
  id: 'm1',
  title: 'Mapeo Edificio Hucha 2026',
  date: '2026-12-19',
  montaje: 'villancicos',
  archived: false,
  createdAt: 1,
  updatedAt: 1,
};

describe('lo que se entiende de cada canal', () => {
  const c = (n: number) => b.canales.find((x) => x.id === `s1c${n}`)!;
  const e = (n: number) => b.canales.find((x) => x.id === `s6c${n}`)!;
  const sal = (n: number) => b.canales.find((x) => x.id === `s7c${n}`)!;

  it('el tipo, para el icono y para agrupar', () => {
    expect(tipoDe(c(2))).toBe('voz');
    expect(tipoDe(c(13))).toBe('ambiente');
    expect(tipoDe(c(17))).toBe('instrumento');
    expect(tipoDe(c(24))).toBe('dca');
    expect(tipoDe(e(9))).toBe('bateria');
    expect(tipoDe(e(10))).toBe('bateria'); // «Caja» (la de la batería)
    expect(tipoDe(e(22))).toBe('playback');
    expect(tipoDe(e(23))).toBe('pa');
    expect(tipoDe(c(11))).toBe('libre');
    expect(tipoDe(sal(1), 'salidas')).toBe('pa');
    expect(tipoDe(sal(5), 'salidas')).toBe('monitor');
  });

  it('el dibujo: guitarra, bajo, teclado, violín, viento…', () => {
    expect(iconoDe(c(2))).toBe('voz');
    // «Unidireccional 10 (Piano)»: la voz de quien toca, no el piano.
    expect(iconoDe(c(10))).toBe('voz');
    expect(iconoDe(c(17))).toBe('guitarra'); // Guitarra Acus #1 (Jesús)
    expect(iconoDe(c(18))).toBe('guitarra'); // Guit Acus #2 (INAL3)
    expect(iconoDe(c(19))).toBe('bajo');
    expect(iconoDe(c(20))).toBe('guitarra'); // Guitarra Eléctrica
    expect(iconoDe(c(21))).toBe('teclado'); // Pianos
    expect(iconoDe(c(22))).toBe('viento'); // Trompeta
    expect(iconoDe(c(23))).toBe('violin');
    expect(iconoDe(c(24))).toBe('dca');
    expect(iconoDe(e(9))).toBe('bateria');
    expect(iconoDe(c(11))).toBe('libre');
    const x = (origen: string, medio?: string) =>
      iconoDe({ ...c(2), origen, medio });
    expect(x('Contrabajo')).toBe('violin');
    expect(x('Cajón')).toBe('percusion');
    expect(x('Portátil (vídeos)')).toBe('ordenador');
    expect(x('Presentador', 'Diadema Shure')).toBe('diadema');
    expect(x('Órgano')).toBe('teclado');
    expect(x('Saxo')).toBe('viento');
  });

  it('persona, inalámbrico, DCA y fader', () => {
    expect(partes(c(2).origen)).toEqual({
      nombre: 'Unidireccional 2',
      quien: 'Chica 2',
    });
    expect(inalambrico(c(1))).toBe(true);
    expect(inalambrico(c(2))).toBe(false);
    expect(dcasDe(c(2))).toEqual([5, 6]);
    expect(faderLabel(c(2), b.secciones[0])).toBe('F2');
  });

  it('dónde se enchufa en el escenario', () => {
    expect(puntoDe(c(2))).toEqual({
      key: 'qu-pac',
      caja: 'QU-PAC',
      canal: 'D2',
      directo: false,
    });
    expect(puntoDe(c(1))).toMatchObject({
      key: 'mesa',
      canal: '1',
      directo: true,
    });
    expect(puntoDe(c(18))).toMatchObject({ key: 'mesa', directo: true });
    expect(puntoDe(c(22))?.canal).toBe('B4');
    expect(puntoDe(sal(1), 'salidas')).toMatchObject({
      caja: 'QU-PAC',
      canal: 'OUT 3',
    });
    expect(puntoDe(sal(7), 'salidas')).toMatchObject({
      key: 'mesa',
      canal: 'OUT 3 - ALT A',
    });
  });

  it('los DCA y los MTX de un banco no se conectan', () => {
    expect(esVirtual(e(1), 'entradas')).toBe(true);
    expect(esVirtual(e(23), 'entradas')).toBe(true);
    expect(esVirtual(e(9), 'entradas')).toBe(false);
    // 22 en el banco F + 9 en el E + 11 salidas.
    expect(seguibles(b)).toHaveLength(42);
  });

  it('OH R comparte el medio de OH L', () => {
    expect(medioDe(b, e(16))).toEqual({
      medio: '2 x Ambientales Rhode',
      compartido: true,
    });
    expect(medioDe(b, e(9))).toEqual({
      medio: 'Micro de bombo',
      compartido: false,
    });
  });
});

describe('estados y Firebase', () => {
  it('crear, marcar y leer: por conectar → conectado → probado', () => {
    let raw = aplicar({}, crearMapeo(meta, b));
    let m = doc(raw, 'm1');
    expect(m.canales).toHaveLength(b.canales.length);
    expect(m.secciones[0].banco).toBe('F');
    expect(progreso(m)).toEqual({ n: 42, con: 0, ok: 0, falla: 0 });
    expect(siguiente('pend')).toBe('con');
    expect(siguiente('con')).toBe('ok');
    expect(siguiente('ok')).toBeNull();
    raw = aplicar(raw, [
      marcar('m1', 's1c2', 'con', 10, 'DP'),
      marcar('m1', 's1c3', 'ok', 11),
      marcar('m1', 's1c4', 'falla', 12),
    ]);
    m = doc(raw, 'm1');
    expect(m.estado.s1c2).toEqual({ s: 'con', at: 10, by: 'DP' });
    expect(progreso(m)).toEqual({ n: 42, con: 2, ok: 1, falla: 1 });
    raw = aplicar(raw, [marcar('m1', 's1c2', 'pend', 13)]);
    expect(doc(raw, 'm1').estado.s1c2).toBeUndefined();
    expect(parseIndex(raw.lista).active[0]).toMatchObject({
      title: meta.title,
      montaje: 'villancicos',
    });
  });

  it('volver a importar conserva lo marcado de los canales que siguen', () => {
    let raw = aplicar({}, crearMapeo(meta, b));
    raw = aplicar(raw, [
      marcar('m1', 's1c2', 'ok', 10),
      marcar('m1', 's6c9', 'con', 11),
    ]);
    // El nuevo documento lleva una fila más arriba: los ids se mueven.
    const nuevo = leerMapeo(
      HUCHA_2026_MD.replace(
        '| 1 | Unidireccional 1 (Jesús)',
        '| 0 | Talkback | Mesa | \\- | IP40 | SM58 | 8 |\n| 1 | Unidireccional 1 (Jesús)',
      ),
    );
    raw = aplicar(raw, reemplazarContenido('m1', doc(raw, 'm1'), nuevo));
    const m = doc(raw, 'm1');
    const chica2 = m.canales.find(
      (c) => c.origen === 'Unidireccional 2 (Chica 2)',
    )!;
    expect(chica2.id).toBe('s1c3');
    expect(m.estado.s1c3?.s).toBe('ok');
    expect(m.estado.s6c9?.s).toBe('con');
    expect(m.estado.s1c2).toBeUndefined();
  });

  it('borrar deja la marca en el índice (para que la semilla no vuelva)', () => {
    let raw = aplicar({}, crearMapeo(meta, b));
    raw = aplicar(raw, borrarMapeo('m1', 5));
    const ix = parseIndex(raw.lista);
    expect(ix.active).toEqual([]);
    expect(ix.ids.has('m1')).toBe(true);
    expect(doc(raw, 'm1').canales).toEqual([]);
  });
});

describe('material', () => {
  const lineas = material(b);
  const de = (label: string) => lineas.find((l) => l.label === label);

  it('cuenta los micros, las cajas y los cables del medio', () => {
    expect(de('Shure SM')?.n).toBe(4);
    expect(de('Shure Beta')?.n).toBe(2);
    expect(de('Ambientales Rhode')?.n).toBe(2);
    expect(de('Canon')?.n).toBe(9);
    expect(lineas[0].k).toBe('micro');
  });

  it('deduce un XLR por cada micro que va a una caja (OH R incluido)', () => {
    const xlr = de('Cable XLR (micro → caja)');
    expect(xlr?.deducido).toBe(true);
    expect(xlr?.canales).toContain('s6c16');
    // Los inalámbricos que van directo a la mesa no llevan.
    expect(xlr?.canales).not.toContain('s1c1');
  });

  it('las alternativas y la búsqueda en el inventario', () => {
    expect(
      piezasDeMedio('Jack + Caja Inyección (latiguillo) o Inal 4'),
    ).toEqual({
      piezas: [
        { n: 1, label: 'Jack' },
        { n: 1, label: 'Caja Inyección' },
      ],
      alternativas: ['Inal 4'],
    });
    expect(piezasDeMedio('DCA').piezas).toEqual([]);
    expect(palabrasBusqueda('Shure SM Inalámbrico')).toEqual([
      'shure',
      'sm',
      'inalambrico',
    ]);
  });
});

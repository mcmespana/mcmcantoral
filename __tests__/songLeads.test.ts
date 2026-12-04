/**
 * Quién empieza y quién tiene solo (`utils/songLeads.ts`): el 🎺 / 🎸 de la
 * hoja de papel, sacado de la canción (su `.cho` y sus apuntes), no tecleado
 * aparte.
 */
import type { Apunte } from '@/services/apuntes/model';
import { leadHelp } from '@/components/apuntes/ApunteSheet';
import {
  firstLyricLine,
  leadsA11y,
  leadsFromSong,
  readLeadText,
  soloMarks,
  titleWithLeads,
} from '@/utils/songLeads';

const cho = [
  '{title: Feliz Navidad}', // 0
  '{arr: Intro: solo guitarra}', // 1
  '[G] [D] [Em]', // 2 (acordes sin letra: aún es la entrada)
  '[G]Feliz Navi[D]dad', // 3
  '{c: Solo de trompeta}', // 4
  '[G]Próspero año', // 5
].join('\n');

const apunte = (p: Partial<Apunte>): Apunte => ({
  id: 'x',
  song: { category: 'navidad', filename: 'feliz.cho' },
  line: 5,
  lineHash: '',
  lineText: '',
  layer: 'todos',
  kind: 'texto',
  text: '',
  updatedAt: 0,
  ...p,
});

describe('leer un texto de arreglo', () => {
  it('instrumentos (sin tildes ni mayúsculas) y si es entrada o solo', () => {
    expect(readLeadText('Intro: solo GUITARRA')).toEqual({
      kind: 'intro',
      inst: ['guitarra'],
    });
    expect(readLeadText('Solo de trompeta y violín')).toEqual({
      kind: 'solo',
      inst: ['viento', 'cuerda'],
    });
    expect(readLeadText('aquí entran los violines').kind).toBeNull();
    // «solo voces» es «sin instrumentos», no un solo de voz.
    expect(readLeadText('solo voces').inst).toEqual([]);
    // El contrabajo es de cuerda, no un bajo.
    expect(readLeadText('contrabajo').inst).toEqual(['cuerda']);
  });

  it('la primera línea con letra (los acordes sueltos son entrada)', () => {
    expect(firstLyricLine(cho)).toBe(3);
  });
});

describe('las marcas de una canción', () => {
  it('del .cho: el arreglo de la entrada empieza; el de en medio es solo', () => {
    expect(leadsFromSong(cho)).toEqual({
      intro: ['guitarra'],
      solo: ['viento'],
    });
    expect(leadsFromSong('{title: X}\nLa letra')).toEqual({});
  });

  it('de los apuntes: marca intro / solo para un instrumento, o un texto', () => {
    expect(
      leadsFromSong('[G]Letra', [
        apunte({ kind: 'marca', text: 'intro', layer: 'inst:viento', line: 0 }),
        apunte({ kind: 'marca', text: 'solo', layer: 'inst:teclado' }),
        apunte({ kind: 'texto', text: 'solo de bajo' }),
        // Sin instrumento no hay emoji que poner.
        apunte({ kind: 'marca', text: 'solo', layer: 'yo' }),
      ]),
    ).toEqual({ intro: ['viento'], solo: ['bajo', 'teclado'] });
  });

  it('un solo antes de la letra es que empieza con él', () => {
    expect(
      leadsFromSong(cho.replace('{arr: Intro: solo guitarra}', ''), [
        apunte({ kind: 'marca', text: 'solo', layer: 'inst:cuerda', line: 1 }),
      ]).intro,
    ).toEqual(['cuerda']);
  });

  it('cómo se lee: quien empieza delante, los solos detrás', () => {
    const l = leadsFromSong(cho);
    expect(titleWithLeads('Feliz Navidad', l)).toBe('🎸 Feliz Navidad 🎺');
    expect(titleWithLeads('Otra', {})).toBe('Otra');
    expect(leadsA11y({ intro: ['viento'], solo: ['guitarra', 'bajo'] })).toBe(
      'empieza viento; solo de guitarras y bajos',
    );
    expect(titleWithLeads('X', { solo: ['bajo'] })).toBe('X bajo');
  });
});

describe('el apunte «intro» / «solo» dice dónde saldrá', () => {
  it('con instrumento, su emoji y dónde; sin él, que lo elija', () => {
    expect(leadHelp('intro', 'inst:viento')).toMatch(/🎺 al principio/);
    expect(leadHelp('solo', 'inst:guitarra')).toMatch(/🎸 al final/);
    expect(leadHelp('solo', 'todos')).toMatch(/Elige el instrumento/);
  });
});

describe('outro', () => {
  it('«la trompeta cierra» va al final, con los solos', () => {
    const l = leadsFromSong(
      'Letra\n{arr: Outro: trompeta}\n{c: Solo de guitarra}',
    );
    expect(l).toEqual({ solo: ['guitarra'], outro: ['viento'] });
    expect(soloMarks(l)).toBe('🎸 🎺');
    expect(leadsA11y(l)).toBe('solo de guitarras; cierra viento');
  });

  it('lo que se escribe en el cantoral real: abreviaturas, oficios y emojis', () => {
    expect(readLeadText('Intro GUIT + VIOLIN - Cajon con voz')).toEqual({
      kind: 'intro',
      inst: ['guitarra', 'percusion', 'cuerda'],
    });
    expect(readLeadText('Instrumental trompetero').inst).toEqual(['viento']);
    expect(readLeadText('Intro musical 🎺')).toEqual({
      kind: 'intro',
      inst: ['viento'],
    });
    expect(readLeadText('Intro violón: Es el señor').inst).toEqual(['cuerda']);
    expect(readLeadText('🎹 solo').inst).toEqual(['teclado']);
  });

  it('«Final» con instrumento es el cierre (la etiqueta del admin)', () => {
    expect(readLeadText('Violín · Final')).toEqual({
      kind: 'outro',
      inst: ['cuerda'],
    });
    expect(readLeadText('Estribillo final').inst).toEqual([]);
  });
});

/**
 * Emparejar canciones con las lecturas (`utils/readingThemes.ts`): por el tema
 * del domingo y no por palabras sueltas, que era lo que proponía canciones con
 * motivos como «dije, nadie».
 */
import { READING_THEMES } from '@/constants/readingThemes';
import { countThemes, matchReadings } from '@/utils/readingThemes';

const song = (filename: string, content: string, title = filename) => ({
  filename,
  title,
  content,
});
const gospel = (text: string, cite?: string) => [{ text, weight: 2, cite }];
const ranked = (...args: Parameters<typeof matchReadings>) =>
  [...matchReadings(...args).values()].sort((a, b) => b.score - a.score);

it('los motivos son cortos: tres palabras como mucho', () => {
  for (const { label } of READING_THEMES) {
    expect(label.split(' ').length).toBeLessThanOrEqual(3);
    expect(label.length).toBeLessThanOrEqual(16);
  }
});

it('las palabras de los temas están como se comparan: sin tildes ni mayúsculas', () => {
  for (const { words, not = '' } of READING_THEMES) {
    for (const w of `${words} ${not}`.trim().split(/\s+/))
      expect(w).toMatch(/^[a-zñ_]+\*?$/);
  }
});

it('cuenta temas sin acordes ni directivas, y las palabras partidas por ellos', () => {
  const n = countThemes('{title: Luz}\n[Do]Tu l[Sol]uz alum[Fa]bra el pan');
  expect(n.get('luz')).toBe(2);
  expect(n.get('pan')).toBe(1);
});

it('lo que se parece y no es, no cuenta', () => {
  expect(countThemes('un espíritu inmundo').has('espiritu')).toBe(false);
  expect(countThemes('fue María la Magdalena').has('maria')).toBe(false);
  expect(countThemes('bajó el Espíritu').get('espiritu')).toBe(1);
});

it('compartir palabras sueltas no basta', () => {
  const songs = [
    song('suelta', 'Nadie me dijo nunca que en medio de la noche vendrías'),
    song('luz', 'Sois la luz del mundo, brille vuestra luz'),
  ];
  const text =
    'Nadie enciende una lámpara y la pone en medio. Yo os lo dije: sois la luz del mundo, brille vuestra luz.';
  expect(ranked(gospel(text), songs)).toMatchObject([
    { filename: 'luz', why: 'Luz' },
  ]);
});

it('una mención de pasada no hace que la canción vaya de eso', () => {
  const songs = [
    song(
      'dePasada',
      'Amor, tu amor, amigo, ternura; caminando por el camino un día vi la luz',
    ),
  ];
  expect(ranked(gospel('La luz brilla en la tiniebla, la luz'), songs)).toEqual(
    [],
  );
});

it('si la canción es ese mismo pasaje, va la primera y lo dice', () => {
  const songs = [
    song('confia', 'No temas, no tengas miedo, confía, no temas'),
    song('isaias', 'Te he llamado por tu nombre', '54. No Temas - Is 43'),
    song('otro', 'Te he llamado por tu nombre', 'Otro - Is 12'),
  ];
  const out = ranked(
    gospel('No temas, yo te he llamado. No temas.', 'Isaías 43, 1-7'),
    songs,
  );
  expect(out[0]).toMatchObject({ filename: 'isaias', why: 'Lectura del día' });
  expect(out.map((m) => m.filename)).toContain('confia');
  expect(out.find((m) => m.filename === 'otro')?.why).not.toBe(
    'Lectura del día',
  );
});

it('las notas de la web de las lecturas no son lectura', () => {
  const songs = [song('pan', 'El pan de tu mesa, pan partido')];
  const text =
    'En aquel tiempo habló.\n\nNOTA: también puede leerse la del pan y la mesa, el pan de vida.';
  expect(ranked(gospel(text), songs)).toEqual([]);
});

it('sin lecturas, nada', () => {
  expect(matchReadings([], [song('a', 'luz luz luz')]).size).toBe(0);
});

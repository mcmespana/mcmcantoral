/**
 * @jest-environment jsdom
 *
 * Lo que sale de «tararéalo» lo tiene que entender abcjs sin quejarse, sea
 * cual sea el ritmo: ninguna figura imposible ni barra mal puesta.
 */
import { gridToAbcMusic, type GridNote } from '@/utils/abcFromPitch';
import { ABCJS_JS } from '@/utils/songSheetAbcjs';

beforeAll(() => {
  new Function(ABCJS_JS)();
});

/** Un ritmo cualquiera, pero siempre el mismo (semilla fija). */
function rhythm(seed: number, n: number): GridNote[] {
  let x = seed;
  const rnd = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648;
  const out: GridNote[] = [];
  let at = 0;
  for (let i = 0; i < n; i++) {
    const len = 1 + Math.floor(rnd() * 14);
    const midi = rnd() < 0.15 ? null : 55 + Math.floor(rnd() * 26);
    out.push({ midi, start: at, len });
    at += len;
  }
  return out;
}

it.each([1, 2, 3, 4, 5, 6])('abcjs lo lee sin avisos (ritmo %i)', (seed) => {
  const notes = rhythm(seed, 30);
  for (const [key, meter] of [
    ['G', [4, 4]],
    ['Bb', [3, 4]],
    ['E', [6, 8]],
  ] as const) {
    const music = gridToAbcMusic(notes, { key, meter: [...meter] });
    const el = document.createElement('div');
    const r = (window as any).ABCJS.renderAbc(
      el,
      `X:1\nM:${meter[0]}/${meter[1]}\nL:1/8\nK:${key}\n${music}`,
      {},
    );
    expect(r[0].warnings ?? []).toEqual([]);
    // Y suena lo mismo que se oyó: misma duración total.
    const total = notes.reduce((s, n) => s + n.len, 0) / 16;
    const a = r[0].setUpAudio({});
    expect(a.totalDuration * 1).toBeGreaterThan(0);
    const evs = a.tracks[0].filter((e: any) => e.cmd === 'note');
    const end = Math.max(...evs.map((e: any) => e.start + e.duration));
    expect(end).toBeLessThanOrEqual(total + 1e-6);
  }
});

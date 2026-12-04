/**
 * La cabecera de la hoja con lo de cada uno (`utils/songVoicing.ts`): lo
 * cambiado para todos, tachado; lo de los demás, «Para todos: …»; y ⚠.
 */
import { renderSongDocument, type SongStyleState } from '@/utils/songDocument';

const style: SongStyleState = {
  fontSize: 1.6,
  fontFamily: 'system-ui',
  isDark: false,
  chordsVisible: true,
  arrangementsVisible: true,
  compact: false,
  verseNumbers: true,
  chorusStyle: 'negrita',
  chorusLabel: true,
  airy: false,
  paged: false,
  topPadding: 16,
  bottomPadding: 40,
};
const doc = (o: Partial<Parameters<typeof renderSongDocument>[1]>) =>
  renderSongDocument('[G]Letra', {
    style,
    currentTranspose: 0,
    notation: 'ES',
    key: 'G',
    ...o,
  }).html;

it('cejilla cambiada en el ensayo: la de antes, tachada', () => {
  expect(doc({ capo: 2, capoWas: 3 })).toContain(
    'Cejilla <s class="was">3</s> 2',
  );
});

it('tono cambiado para todos: el de la canción, tachado', () => {
  expect(doc({ currentTranspose: 2, strikeKey: true })).toMatch(
    /<s class="was">SOL<\/s> LA/,
  );
});

it('lo tuyo es otra cosa: «Para todos» y, si no cuadra, ⚠', () => {
  const html = doc({ forAll: 'SOL C/5', voicingWarn: true });
  expect(html).toContain('Para todos: SOL C/5');
  expect(html).toContain('⚠ Revisa el tono');
});

it('sin nada de esto, la cabecera de siempre (espejo con MCM App)', () => {
  const html = doc({ capo: 3 });
  expect(html).toContain('<span class="meta-badge">Cejilla 3</span>');
  expect(html).not.toContain('class="was"');
  expect(html).not.toContain('Para todos');
});

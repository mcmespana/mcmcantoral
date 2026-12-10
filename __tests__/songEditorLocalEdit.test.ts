/**
 * Lo que se guarda desde la app (editor, «Dejar este tono», un arreglo desde
 * la hoja) se ve ya en este aparato. Las canciones con marcado (2ª voz…) se
 * pintan con `contentMarkup` (`preferMarkup`): si el cambio no llegaba ahí,
 * la versión de antes lo tapaba hasta que publicaba el cantoral (revisión,
 * 10/12/2026: las seis de Navidad que lo llevan).
 */
import { withLocalEdit } from '@/services/songEditorService';
import { preferMarkup, type SongsData } from '@/utils/filterSongsData';

const data: SongsData = {
  navidad: {
    categoryTitle: 'Navidad',
    songs: [
      {
        title: 'Noche',
        filename: 'noche.cho',
        content: '[G]Noche',
        contentMarkup: '[G]<i>Noche</i>',
      },
      { title: 'Paz', filename: 'paz.cho', content: '[C]Paz' },
    ],
  },
};

it('con marcado, lo nuevo va también ahí y es lo que se ve', () => {
  const after = '{arr: Solo violín}\n[G]<i>Noche</i>';
  const next = withLocalEdit(data, 'navidad', 'noche.cho', { content: after });
  expect(next?.navidad.songs[0]).toMatchObject({
    content: after,
    contentMarkup: after,
  });
  expect(preferMarkup(next ?? null)?.navidad.songs[0].content).toBe(after);
});

it('sin marcado, o sin tocar la letra, no se inventa ninguno', () => {
  const paz = withLocalEdit(data, 'navidad', 'paz.cho', {
    content: '{arr: Solo}\n[C]Paz',
  });
  expect(paz?.navidad.songs[1]).not.toHaveProperty('contentMarkup');
  const key = withLocalEdit(data, 'navidad', 'noche.cho', { key: 'A' });
  expect(key?.navidad.songs[0]).toMatchObject({
    key: 'A',
    contentMarkup: '[G]<i>Noche</i>',
  });
});

it('una canción que no está, sin cambios', () => {
  expect(
    withLocalEdit(data, 'navidad', 'no.cho', { content: 'x' }),
  ).toBeUndefined();
});

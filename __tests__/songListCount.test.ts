/**
 * El recuento de la lista de canciones concuerda en número: «1 canción
 * encontrada», no «1 canción encontradas» (lo que salía al buscar).
 */
import { songCountLabel } from '@/screens/song-list/songListData';

it('una canción va en singular, también al buscar', () => {
  expect(songCountLabel(1, false)).toBe('1 canción');
  expect(songCountLabel(1, true)).toBe('1 canción encontrada');
});

it('varias (o ninguna) van en plural', () => {
  expect(songCountLabel(0, true)).toBe('0 canciones encontradas');
  expect(songCountLabel(2, false)).toBe('2 canciones');
  expect(songCountLabel(32, true)).toBe('32 canciones encontradas');
});

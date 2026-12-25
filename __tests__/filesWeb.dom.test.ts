/**
 * @jest-environment jsdom
 *
 * El «disco» de la web (`services/catalog/files.web.ts`): qué ficheros hay y
 * el aviso cuando otra pestaña guarda algo.
 */
import { makeFiles } from '@/services/catalog/files.web';

it('lista solo lo suyo', async () => {
  const mine = makeFiles('repertorios');
  await mine.write('a.json', '{}');
  await makeFiles('catalogo').write('actual.json', '{}');
  expect(await mine.list()).toEqual(['a.json']);
});

it('avisa de lo que guarda otra pestaña en su carpeta, y al volver a ella', () => {
  const changed = jest.fn();
  makeFiles('repertorios').watch!(changed);
  const other = (key: string) =>
    window.dispatchEvent(new StorageEvent('storage', { key }));
  other('@catalogo/actual.json');
  expect(changed).not.toHaveBeenCalled();
  other('@repertorios/indice.json');
  expect(changed).toHaveBeenCalledTimes(1);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(changed).toHaveBeenCalledTimes(2);
});

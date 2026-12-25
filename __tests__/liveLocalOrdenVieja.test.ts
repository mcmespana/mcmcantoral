/**
 * Quien co-dirige por la wifi y se está bajando el cantoral: que el servidor
 * le rechace una orden por vieja (`stale`, con su `id`) no es que el servidor
 * haya cambiado de cantoral (`stale` sin `id`).
 */
import { LocalClient } from '@/services/live/local/client';
import { encodeLine } from '@/services/live/local/framing';
import type { LiveSocket, WireMessage } from '@/services/live/local/wire';
import { sha256Hex } from '@/utils/sha256';

function descargando() {
  const text = JSON.stringify({ v: 1, songs: 'x'.repeat(30) });
  const parts = [text.slice(0, 10), text.slice(10, 20), text.slice(20)];
  const sent: WireMessage[] = [];
  let recibe: (s: string) => void = () => {};
  const socket: LiveSocket = {
    write: (l) => sent.push(JSON.parse(l) as WireMessage),
    end: () => {},
    onData: (cb) => (recibe = cb),
    onClose: () => {},
  };
  const onCatalog = jest.fn();
  const client = new LocalClient({
    deviceId: 'yo',
    sessionId: 's',
    getCatalogUpdatedAt: () => 0,
    autoAcceptCatalog: true,
    onCatalog,
  });
  client.start(() => socket);
  const llega = (m: WireMessage) => recibe(encodeLine(m));
  llega({ op: 'welcome', serverId: 'srv' } as WireMessage);
  llega({
    op: 'catalog-offer',
    updatedAt: 5,
    sha256: sha256Hex(text),
    chunks: 3,
    bytes: text.length,
  });
  const trozo = (i: number) =>
    llega({ op: 'catalog-chunk', updatedAt: 5, i, n: 3, data: parts[i] });
  const pedidos = () =>
    sent.flatMap((m) =>
      'op' in m && m.op === 'catalog-request' ? m.from : [],
    );
  return { client, llega, trozo, pedidos, onCatalog };
}

it('una orden rechazada por vieja no corta la descarga del cantoral', () => {
  const d = descargando();
  d.trozo(0);
  d.llega({ op: 'error', code: 'stale', id: 1 });
  d.trozo(1);
  d.trozo(2);
  d.client.stop();
  expect(d.onCatalog).toHaveBeenCalledTimes(1);
});

it('si el servidor ya no tiene ese cantoral, se empieza de cero con el nuevo', () => {
  const d = descargando();
  d.trozo(0);
  d.llega({ op: 'error', code: 'stale' });
  d.trozo(1);
  d.trozo(2);
  expect(d.onCatalog).not.toHaveBeenCalled();
  d.llega({
    op: 'catalog-offer',
    updatedAt: 6,
    sha256: 'otro',
    chunks: 2,
    bytes: 9,
  });
  d.client.stop();
  expect(d.pedidos()).toEqual([0, 0]);
});

/**
 * Los acentos por la wifi del coro (`services/live/local/native.ts`). TCP corta
 * por bytes, y `react-native-tcp-socket` decodifica cada lectura por separado
 * si se le pone `setEncoding`: el socket de mentira hace lo mismo. Los tests
 * con `net` de Node no lo ven, porque Node sí junta los trozos.
 */
import { EventEmitter } from 'events';
import TcpSocket from 'react-native-tcp-socket';
import { Utf8Decoder, encodeLine } from '@/services/live/local/framing';
import { LocalClient } from '@/services/live/local/client';
import { connectLocal } from '@/services/live/local/native';
import type { LiveView } from '@/services/live/protocol';

class RnSocketFake extends EventEmitter {
  private encoding: BufferEncoding | undefined;
  setEncoding(e: BufferEncoding) {
    this.encoding = e;
  }
  setNoDelay() {}
  write() {}
  destroy() {}
  /** `Socket._onDeviceDataEvt` de la librería (6.4.3). */
  llega(bytes: Buffer) {
    this.emit('data', this.encoding ? bytes.toString(this.encoding) : bytes);
  }
}

const TEXTO = 'Corazón de Jesús · ¡Gloria! — «ñ» 🎺 ﷺ';

it('un título con acentos llega bien aunque cada byte venga en una lectura', () => {
  const sock = new RnSocketFake();
  (TcpSocket.createConnection as jest.Mock).mockReturnValueOnce(sock);
  let view: LiveView | null = null;
  const client = new LocalClient({
    deviceId: 'yo',
    sessionId: 's',
    getCatalogUpdatedAt: () => 0,
    onView: (v) => (view = v),
  });
  const stop = connectLocal('10.0.0.2', 1, client);
  const aviso = {
    t: 'aviso',
    id: 'a',
    kind: 'libre',
    text: TEXTO,
    from: 'x',
    ttlMs: 1,
    at: 1,
  };
  const bytes = Buffer.from(
    encodeLine({ type: 'event', event: aviso } as never),
  );
  for (const b of bytes) sock.llega(Buffer.from([b]));
  stop();
  expect(view!.avisos.map((a) => a.text)).toEqual([TEXTO]);
});

describe('Utf8Decoder', () => {
  const lee = (bytes: Buffer, cortes: number[]) => {
    const dec = new Utf8Decoder();
    let out = '';
    let from = 0;
    for (const to of [...cortes, bytes.length]) {
      out += dec.push(bytes.subarray(from, to));
      from = to;
    }
    return out;
  };

  it('da igual por dónde se corte', () => {
    const bytes = Buffer.from(TEXTO);
    for (let i = 0; i <= bytes.length; i++) {
      for (let j = i; j <= bytes.length; j++) {
        expect(lee(bytes, [i, j])).toBe(TEXTO);
      }
    }
  });

  it('un carácter roto de verdad no se come lo siguiente', () => {
    const roto = Buffer.from([0x61, 0xc3, 0x62, 0x0a]);
    expect(lee(roto, [2])).toBe('a\uFFFDb\n');
    expect(lee(roto, [])).toBe('a\uFFFDb\n');
  });
});

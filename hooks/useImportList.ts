/**
 * Traer una playlist de donde sea —un código, la última de un coro, un enlace
 * sin conexión o un archivo—. Siempre entra como playlist aparte y queda
 * abierta (`15-flujos-playlists-y-directo.md` §3.4).
 */
import { useMemo } from 'react';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { useListVocab } from '@/hooks/useListVocab';
import { useWho } from '@/hooks/useListSync';
import { importApuntesFrom } from '@/services/apuntes';
import {
  fromShared,
  isSong,
  listSync,
  newId,
  repertoriosStore,
  type Repertorio,
} from '@/services/repertorios';
import { tramoTamano } from '@/constants/analyticsEvents';
import { trackEvent } from '@/utils/analytics';
import { offlineResolver, parseListFile } from '@/utils/listShare';
import { logger } from '@/utils/logger';
import { decodeOfflinePlaylist } from '@/utils/offlinePlaylist';

function counted(rep: Repertorio): Repertorio {
  trackEvent('playlist_usada', {
    accion: 'importada',
    tamano: tramoTamano(rep.items.filter(isSong).length),
  });
  return rep;
}

/** Un fallo dicho para quien lo lee. */
export function explainImportError(e: unknown): string {
  const msg = String((e as { message?: string })?.message ?? e);
  if (/timeout|network|offline|disconnected/i.test(msg))
    return 'No hay conexión. Prueba otra vez en un momento.';
  // Los nuestros ya vienen en castellano y terminan de contarse solos.
  if (e instanceof Error && !(e as { code?: string }).code && msg) return msg;
  logger.warn('[traer] playlist', e);
  return 'No se ha podido traer. Prueba otra vez.';
}

export function useImportList() {
  const who = useWho();
  const v = useListVocab();
  const { data } = useCatalogSongs({ raw: true });
  return useMemo(
    () => ({
      explain: explainImportError,
      code: async (
        code: string,
        hint?: { name?: string; choir?: { id: string; name: string } },
      ) => {
        await repertoriosStore.init();
        return counted(await listSync.importCode(code, who, hint));
      },
      latest: async (choirId: string) => {
        await repertoriosStore.init();
        return counted(await listSync.importLatest(choirId, who));
      },
      /** El enlace que lleva la playlist dentro. */
      offline: (payload: string): Repertorio => {
        const { songs } = decodeOfflinePlaylist(payload, offlineResolver(data));
        const now = Date.now();
        const rep = songs.length
          ? fromShared(
              { songs },
              {
                id: newId(now),
                now,
                source: { kind: 'file', ref: 'qr' },
                name: `${v.One} ${v.received}`,
              },
            )
          : null;
        if (!rep) throw new Error('No hemos encontrado sus canciones aquí');
        return counted(repertoriosStore.create(rep));
      },
      file: ({ name, text }: { name: string; text: string }): Repertorio => {
        const read = parseListFile(text, {
          now: Date.now(),
          name: name || `${v.One} ${v.imported}`,
        });
        if (!read) throw new Error('Ese archivo no tiene canciones');
        importApuntesFrom(read.raw);
        return counted(repertoriosStore.create(read.rep));
      },
    }),
    [who, v, data],
  );
}

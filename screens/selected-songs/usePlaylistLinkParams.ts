/**
 * Lo que hace la pantalla de la selección al llegar por un enlace o desde
 * otra pantalla con parámetros. Sacado de `SelectedSongsScreen`.
 *
 *   ?p=1234    → playlist por código
 *   ?coro=id   → la ÚLTIMA playlist de ese coro (siempre la de hoy)
 *   ?c=1234|id → sesión de coro en vivo
 *   ?d=…       → QR offline (la playlist entera en el enlace)
 *   ?hoja=…    → abre la hoja del coro o un diálogo concreto
 *
 * En los tres primeros casos se reemplaza la selección directamente y el
 * toast deja 10 s para deshacer: venir de un enlace y que te pregunten tres
 * cosas antes de enseñarte nada era el peor momento posible para un diálogo.
 *
 * Son efectos de un solo disparo (pestillo en un ref). El cuerpo va en un
 * `useEffectEvent`: lee siempre lo último sin que eso vuelva a disparar el
 * efecto, que solo depende de lo que dice cada comentario.
 */
import { useEffect, useEffectEvent, useRef } from 'react';
import { isChoirId } from '@/utils/choirIds';
import {
  decodeOfflinePlaylist,
  type FilenameResolver,
} from '@/utils/offlinePlaylist';
import type {
  CodeDialogState,
  PlaylistSharing,
  SetState,
  SongsData,
  Toast,
} from '@/screens/selected-songs/types';

export function usePlaylistLinkParams({
  routeParams,
  sharing,
  toast,
  handleJoinChoir,
  allSongsData,
  offlineFilenameResolver,
  setCodeDialog,
}: {
  routeParams: unknown;
  sharing: PlaylistSharing;
  toast: Toast;
  handleJoinChoir: (key: string) => Promise<void>;
  allSongsData: SongsData;
  offlineFilenameResolver: FilenameResolver;
  setCodeDialog: SetState<CodeDialogState>;
}) {
  const params: any = (routeParams as any) || {};

  // --- Auto-import al llegar por un enlace (solo al montar) ---------------
  const autoImportAttempted = useRef(false);
  const autoImport = useEffectEvent(() => {
    if (autoImportAttempted.current) return;
    const playlistCode = params.p ?? params.code;
    const choirParam = params.coro;
    const liveKey = params.c;

    if (typeof playlistCode === 'string' && /^\d{4}$/.test(playlistCode)) {
      autoImportAttempted.current = true;
      void sharing.importByCode(playlistCode).catch((e: any) => {
        toast.show({
          variant: 'danger',
          label: e?.message ?? 'No se ha podido importar',
        });
      });
    } else if (typeof choirParam === 'string' && isChoirId(choirParam)) {
      autoImportAttempted.current = true;
      void sharing.importLatestFromChoir(choirParam).catch((e: any) => {
        toast.show({
          variant: 'danger',
          label: e?.message ?? 'No se ha podido importar',
        });
      });
    } else if (typeof liveKey === 'string' && liveKey) {
      autoImportAttempted.current = true;
      void handleJoinChoir(liveKey);
    }
  });
  useEffect(() => {
    autoImport();
  }, []);

  // Desde la cabecera del cantoral: «?hoja=coro» abre la hoja del coro (por
  // su inicio, en cuanto se haya leído el coro guardado) y «?hoja=elegir-coro»
  // directamente en «elige tu coro», para quien aún no tiene ninguno. Vuelve
  // a mirarse cada vez que cambia el coro guardado.
  const sheetParamHandled = useRef(false);
  const handleSheetParam = useEffectEvent(() => {
    if (sheetParamHandled.current) return;
    if (params.hoja === 'elegir-coro') {
      sheetParamHandled.current = true;
      sharing.openSheet('choose');
    } else if (params.hoja === 'coro' && sharing.myChoir) {
      sheetParamHandled.current = true;
      sharing.openSheet('home');
    } else if (params.hoja === 'unirse') {
      // «Unirse a un directo» desde la barra de Inicio: el código o el QR.
      sheetParamHandled.current = true;
      setTimeout(() => setCodeDialog({ variant: 'choir-join' }), 0);
    } else if (params.hoja === 'importar') {
      // «Importar» desde Repertorios: el diálogo de código / QR.
      sheetParamHandled.current = true;
      // Tras montar: abrir un diálogo dentro del efecto encadena renders.
      setTimeout(() => setCodeDialog({ variant: 'cloud-download' }), 0);
    } else if (params.hoja === 'guardar-coro' && sharing.myChoir) {
      // «Subir a mi coro» desde «Cantos para el domingo»: directo al paso de
      // guardar, con la misa ya puesta como selección.
      sheetParamHandled.current = true;
      sharing.openSheet('save');
    }
  });
  const myChoir = sharing.myChoir;
  useEffect(() => {
    handleSheetParam();
  }, [myChoir]);

  // Auto-import de un QR offline (?d=<payload>). Esperamos a que el catálogo
  // esté cargado para poder resolver categoría+número → filename; se vuelve a
  // mirar cada vez que cambia el catálogo.
  const offlineImportAttempted = useRef(false);
  const offlineImport = useEffectEvent(() => {
    if (offlineImportAttempted.current) return;
    const payload = params.d;
    if (typeof payload === 'string' && payload && allSongsData) {
      offlineImportAttempted.current = true;
      const { songs, missing } = decodeOfflinePlaylist(
        payload,
        offlineFilenameResolver,
      );
      if (songs.length === 0) {
        toast.show({ label: 'No se pudo leer la playlist del QR' });
        return;
      }
      sharing.replaceWithUndo(songs, 'Playlist del QR importada', null);
      if (missing > 0) {
        toast.show({
          label: `${missing} canción(es) del QR no están en este dispositivo`,
        });
      }
    }
  });
  useEffect(() => {
    offlineImport();
  }, [allSongsData]);
}

/**
 * Nube y coro en vivo por código: subir, bajar, cambiar el código, borrar,
 * dirigir y seguir. Manejadores sacados tal cual de `SelectedSongsScreen`;
 * los diálogos (código, confirmación, QR, contraseña) siguen siendo estado de
 * la pantalla y aquí solo se abren y cierran.
 */
import { useCallback } from 'react';
import { WEB_BASE_URL } from '@/constants/appLinks';
import type { CodeDialogVariant } from '@/components/playlist/CodeInputModal';
import type { SelectedSong } from '@/contexts/SelectedSongsContext';
import {
  changeCloudPlaylistCode,
  deleteCloudPlaylist,
  fetchCloudPlaylist,
  uploadCloudPlaylist,
} from '@/services/cloudPlaylistService';
import {
  removeChoirPlaylist,
  upsertChoirPlaylist,
} from '@/services/choirDirectoryService';
import {
  choirSessionExists,
  fetchChoirSession,
  fetchLiveChoirSession,
} from '@/services/choirSessionService';
import { logger } from '@/utils/logger';
import {
  decodeOfflinePlaylist,
  type FilenameResolver,
} from '@/utils/offlinePlaylist';
import { playlistSignature } from '@/utils/playlistSync';
import {
  repertorioShareExtras,
  type ChoirSession,
  type CodeDialogState,
  type ConfirmDialogState,
  type PendingOverwrite,
  type PlaylistSharing,
  type QrModalState,
  type SetState,
  type Toast,
} from '@/screens/selected-songs/types';

export function usePlaylistCloudActions({
  selectedSongs,
  sharing,
  choir,
  toast,
  offlineUrl,
  offlineFilenameResolver,
  pendingOverwrite,
  setPendingOverwrite,
  setCodeDialog,
  setConfirmDialog,
  setQrModal,
}: {
  selectedSongs: SelectedSong[];
  sharing: PlaylistSharing;
  choir: ChoirSession;
  toast: Toast;
  offlineUrl: string | undefined;
  offlineFilenameResolver: FilenameResolver;
  pendingOverwrite: PendingOverwrite;
  setPendingOverwrite: SetState<PendingOverwrite>;
  setCodeDialog: SetState<CodeDialogState>;
  setConfirmDialog: SetState<ConfirmDialogState>;
  setQrModal: SetState<QrModalState>;
}) {
  const link = sharing.link;

  /** Guarda el enlace local tras subir con código suelto (sin coro). */
  const rememberUpload = useCallback(
    (code: string, name?: string) => {
      sharing.setLink({
        code,
        name,
        choirId: link?.code === code ? link.choirId : undefined,
        choirName: link?.code === code ? link.choirName : undefined,
        signature: playlistSignature(selectedSongs),
        syncedAt: Date.now(),
        owned: true,
      });
    },
    [sharing, link, selectedSongs],
  );

  // Se declara antes que las dos subidas que la usan: declarada detrás, el
  // compilador lo veía como acceso en zona muerta y dejaba de seguir sus
  // cambios (el `offlineUrl` del QR).
  const showUploadSuccess = useCallback(
    (code: string, name?: string) => {
      setQrModal({
        title: name
          ? `«${name}» subida con el código ${code}`
          : `Subida con el código ${code}`,
        url: `${WEB_BASE_URL}/playlist?p=${code}`,
        code,
        offlineUrl,
      });
    },
    [offlineUrl, setQrModal],
  );

  /**
   * Subida por CÓDIGO (opción secundaria; lo normal es subir al coro).
   *
   * Si el código está ocupado ya no es un callejón sin salida: cualquiera
   * puede machacarlo escribiendo la contraseña, y si la playlist la subiste tú
   * desde este mismo dispositivo ni siquiera se pide.
   */
  const handleUploadToCloud = useCallback(
    async (code: string, name?: string) => {
      const existing = await fetchCloudPlaylist(code);
      const mine =
        !!existing &&
        ((!!existing.ownerDeviceId &&
          existing.ownerDeviceId === sharing.identity.deviceId) ||
          (link?.code === code && link.owned));
      if (existing && !mine) {
        // Ocupado por otra persona: se puede machacar con la contraseña o
        // coger otro código. Cerramos el diálogo para no apilar modales.
        setCodeDialog(null);
        setConfirmDialog({
          title: 'Ese código ya está ocupado',
          description: `Hay una playlist${
            existing.name ? ` («${existing.name}»)` : ''
          } en el código ${code}. Puedes machacarla con la contraseña del coro o subir la tuya con otro código.`,
          actions: [
            {
              label: 'Sobrescribirla…',
              variant: 'danger',
              onPress: () => {
                setConfirmDialog(null);
                setPendingOverwrite({ code, name: name ?? existing.name });
              },
            },
            {
              label: 'Elegir otro código',
              variant: 'primary',
              onPress: () => {
                setConfirmDialog(null);
                setCodeDialog({ variant: 'cloud-upload' });
              },
            },
            {
              label: 'Cancelar',
              variant: 'secondary',
              onPress: () => setConfirmDialog(null),
            },
          ],
        });
        // Lanzamos error para que el diálogo no se cierre automáticamente.
        throw new Error('__handled__');
      }
      await uploadCloudPlaylist(code, selectedSongs, {
        name,
        createdAt: existing?.createdAt,
        choirId: existing?.choirId,
        choirName: existing?.choirName,
        by: sharing.identity.name,
        ownerDeviceId: sharing.identity.deviceId,
        ...repertorioShareExtras(),
      });
      rememberUpload(code, name);
      setCodeDialog(null);
      showUploadSuccess(code, name);
    },
    [
      selectedSongs,
      link,
      sharing.identity,
      rememberUpload,
      showUploadSuccess,
      setCodeDialog,
      setConfirmDialog,
      setPendingOverwrite,
    ],
  );

  /** Subida tras validar la contraseña de sobrescritura. */
  const handleConfirmOverwrite = useCallback(async () => {
    const pending = pendingOverwrite;
    setPendingOverwrite(null);
    if (!pending) return;
    try {
      const existing = await fetchCloudPlaylist(pending.code);
      await uploadCloudPlaylist(pending.code, selectedSongs, {
        name: pending.name,
        createdAt: existing?.createdAt,
        choirId: existing?.choirId,
        choirName: existing?.choirName,
        by: sharing.identity.name,
        ownerDeviceId: sharing.identity.deviceId,
        ...repertorioShareExtras(),
      });
      rememberUpload(pending.code, pending.name);
      showUploadSuccess(pending.code, pending.name);
    } catch (e: any) {
      toast.show({ label: e?.message ?? 'Error al subir' });
    }
  }, [
    pendingOverwrite,
    setPendingOverwrite,
    selectedSongs,
    sharing.identity,
    rememberUpload,
    showUploadSuccess,
    toast,
  ]);

  /** Desde la pestaña "con código" del QR cuando aún no se ha subido. */
  const handleQrRequestUpload = useCallback(() => {
    setQrModal(null);
    setCodeDialog({ variant: 'cloud-upload' });
  }, [setQrModal, setCodeDialog]);

  const showChoirSuccess = useCallback(
    (code: string) => {
      setQrModal({
        title: `Sesión coro con el código ${code}`,
        url: `${WEB_BASE_URL}/coro?c=${code}`,
        code,
      });
    },
    [setQrModal],
  );

  const handleDownloadFromCloud = useCallback(
    async (code: string) => {
      await sharing.importByCode(code);
      setCodeDialog(null);
    },
    [sharing, setCodeDialog],
  );

  /**
   * QR offline escaneado desde el diálogo de importar: la playlist viene
   * entera dentro del propio código, así que no hay descarga — se resuelve
   * contra el catálogo cacheado igual que el deep link `?d=`.
   */
  const handleScannedOfflinePlaylist = useCallback(
    (payload: string) => {
      const { songs, missing } = decodeOfflinePlaylist(
        payload,
        offlineFilenameResolver,
      );
      if (songs.length === 0) {
        toast.show({ label: 'No se pudo leer la playlist del QR' });
        return;
      }
      setCodeDialog(null);
      sharing.replaceWithUndo(songs, 'Playlist del QR importada', null);
      if (missing > 0) {
        toast.show({
          label: `${missing} canción(es) del QR no están en este dispositivo`,
        });
      }
    },
    [sharing, offlineFilenameResolver, toast, setCodeDialog],
  );

  /** QR de coro escaneado desde "importar": traemos su última playlist. */
  const handleScannedChoirQr = useCallback(
    (choirId: string) => {
      setCodeDialog(null);
      void sharing.importLatestFromChoir(choirId).catch((e: any) => {
        toast.show({
          variant: 'danger',
          label: e?.message ?? 'No se ha podido importar',
        });
      });
    },
    [sharing, toast, setCodeDialog],
  );

  const handleChangeCloudCode = useCallback(
    async (newCode: string) => {
      if (!link) return;
      await changeCloudPlaylistCode(link.code, newCode);
      // El índice del coro va por código, así que hay que rehacer la entrada.
      if (link.choirId) {
        try {
          await removeChoirPlaylist(link.choirId, link.code);
          await upsertChoirPlaylist(link.choirId, {
            code: newCode,
            name: link.name ?? `Playlist ${newCode}`,
            createdAt: link.syncedAt,
            updatedAt: Date.now(),
            songCount: selectedSongs.length,
            ownerDeviceId: sharing.identity.deviceId,
          });
        } catch (e) {
          logger.error('reindex choir playlist error', e);
        }
      }
      sharing.setLink({ ...link, code: newCode });
      setCodeDialog(null);
      toast.show({ label: `Código cambiado a ${newCode}` });
    },
    [link, toast, sharing, selectedSongs.length, setCodeDialog],
  );

  const handleDeleteFromCloud = useCallback(async () => {
    if (!link) return;
    const { code, choirId, name } = link;
    setConfirmDialog({
      title: `Borrar «${name ?? code}» de la nube`,
      description: choirId
        ? 'Desaparece del histórico del coro y nadie podrá importarla.'
        : 'Cualquiera con el código dejará de poder importarla.',
      actions: [
        {
          label: 'Borrar de la nube',
          variant: 'danger',
          onPress: async () => {
            setConfirmDialog(null);
            try {
              await deleteCloudPlaylist(code);
              if (choirId) await removeChoirPlaylist(choirId, code);
              sharing.setLink(null);
              toast.show({ label: 'Borrada de la nube' });
            } catch (e: any) {
              toast.show({ label: e?.message ?? 'Error al borrar' });
            }
          },
        },
        {
          label: 'Cancelar',
          variant: 'secondary',
          onPress: () => setConfirmDialog(null),
        },
      ],
    });
  }, [link, toast, sharing, setConfirmDialog]);

  // --- Coro -----------------------------------------------------------------

  const handleStartChoir = useCallback(
    async (code: string) => {
      const exists = await choirSessionExists(code);
      if (exists) {
        setCodeDialog(null);
        const existing = await fetchChoirSession(code);
        setConfirmDialog({
          title: 'Código de coro ocupado',
          description: existing
            ? `Ya hay una sesión activa con código ${code}. ¿Sobrescribirla?`
            : 'Ese código ya está en uso.',
          actions: [
            {
              label: 'Sobrescribir',
              variant: 'danger',
              onPress: async () => {
                setConfirmDialog(null);
                try {
                  await choir.startAsMaster(code, selectedSongs, {
                    name: sharing.identity.name,
                  });
                  showChoirSuccess(code);
                } catch (e: any) {
                  toast.show({ label: e?.message ?? 'Error al iniciar' });
                }
              },
            },
            {
              label: 'Elegir otro código',
              variant: 'primary',
              onPress: () => {
                setConfirmDialog(null);
                setCodeDialog({ variant: 'choir-start' });
              },
            },
            {
              label: 'Cancelar',
              variant: 'secondary',
              onPress: () => setConfirmDialog(null),
            },
          ],
        });
        throw new Error('__handled__');
      }
      await choir.startAsMaster(code, selectedSongs, {
        name: sharing.identity.name,
      });
      setCodeDialog(null);
      showChoirSuccess(code);
    },
    [
      choir,
      selectedSongs,
      toast,
      showChoirSuccess,
      sharing.identity.name,
      setCodeDialog,
      setConfirmDialog,
    ],
  );

  const handleJoinChoir = useCallback(
    async (key: string) => {
      // `fetchLive…` ignora las caducadas (24 h): mejor decir "no hay sesión"
      // que meter al usuario en una que va a expulsarle en el siguiente tic.
      const session = await fetchLiveChoirSession(key);
      if (!session) {
        throw new Error('No hay ninguna sesión de coro abierta ahí');
      }
      // La playlist del líder pasa a ser la nuestra — con 10 s para deshacer,
      // que unirse al coro no debería costarte tu propia lista.
      sharing.replaceWithUndo(
        session.playlist || [],
        `Sigues a ${session.master?.name || 'el líder'}${
          session.choirName ? ` en ${session.choirName}` : ''
        }`,
        null,
      );
      await choir.joinAsSlave(key);
      setCodeDialog(null);
    },
    [choir, sharing, setCodeDialog],
  );

  const handleChangeChoirCode = useCallback(
    async (newCode: string) => {
      if (!choir.code) return;
      await choir.changeCode(newCode);
      setCodeDialog(null);
      toast.show({ label: `Código coro: ${newCode}` });
    },
    [choir, toast, setCodeDialog],
  );

  /** Qué hace el «Aceptar» del diálogo de código según con qué se abrió. */
  const submitForVariant = (
    variant: CodeDialogVariant,
    initial?: string,
  ): ((code: string, name?: string) => Promise<void>) => {
    switch (variant) {
      case 'cloud-upload':
        return handleUploadToCloud;
      case 'cloud-download':
        return handleDownloadFromCloud;
      case 'choir-start':
        return handleStartChoir;
      case 'choir-join':
        return handleJoinChoir;
      case 'change-code':
        // El mismo diálogo sirve para renombrar el código de la playlist y el
        // de la sesión de coro. Lo desambigua el código con el que se abrió:
        // si es el de la sesión en curso, estamos cambiando el del coro.
        return initial && initial === choir.code && choir.mode === 'master'
          ? handleChangeChoirCode
          : link
            ? handleChangeCloudCode
            : async () => {};
    }
  };

  return {
    handleConfirmOverwrite,
    handleQrRequestUpload,
    handleScannedOfflinePlaylist,
    handleScannedChoirQr,
    handleDeleteFromCloud,
    handleJoinChoir,
    submitForVariant,
  };
}

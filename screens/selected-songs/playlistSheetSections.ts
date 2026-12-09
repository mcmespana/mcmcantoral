/**
 * Las secciones del menú «⋯» de la selección. Función pura sacada de
 * `SelectedSongsScreen` (la pantalla la envuelve en su `useMemo`).
 *
 * Reordenado en octubre de 2026: había crecido a 16 opciones mezclando el
 * modelo nuevo (coro) con el antiguo (códigos sueltos), con dos entradas que
 * hacían exactamente lo mismo («Coro: X» y «Dirigir o seguir a mi coro» abrían
 * la misma hoja) y un «Vaciar» que ya está en la cabecera.
 *
 * Ahora arriba solo lo de cada semana —el coro y compartir— y la trastienda
 * (códigos, archivos, gestionar la copia en la nube) queda plegada tras
 * «Más opciones» cuando el menú es largo. Nada se ha quitado: lo que sobra
 * está a un toque más.
 */
import { Platform } from 'react-native';
import { WEB_BASE_URL } from '@/constants/appLinks';
import type {
  PlaylistAction,
  PlaylistActionSection,
} from '@/components/playlist/PlaylistActionsBottomSheet';
import { openCantoral } from '@/utils/cantoralNavigation';
import { isChoirId } from '@/utils/choirIds';
import { liturgicalDayOf, shortDateEs } from '@/utils/liturgicalDay';
import type {
  ChoirHistory,
  ChoirSession,
  CodeDialogState,
  PlaylistSharing,
  QrModalState,
} from '@/screens/selected-songs/types';

export interface PlaylistSheetInput {
  sharing: PlaylistSharing;
  sung: ChoirHistory;
  choir: ChoirSession;
  hasSongs: boolean;
  songCount: number;
  offlineUrl: string | undefined;
  /** Fecha ISO del domingo al que apuntan «Cantos» y «Lecturas». */
  sunday: string;
  openQr: (qr: QrModalState) => void;
  openCodeDialog: (dialog: CodeDialogState) => void;
  onShareText: () => void;
  onExportPdf: () => void;
  onExportFile: () => void;
  onImportFile: () => void;
  onDeleteFromCloud: () => void;
  onOpenSundayReadings: () => void;
}

/** «Mi coro»: la vía principal, nadie tiene que acordarse de códigos. */
function coroSection({
  sharing,
  sung,
  hasSongs,
  songCount,
  openQr,
}: PlaylistSheetInput): PlaylistAction[] {
  const link = sharing.link;
  const hub: PlaylistAction = {
    id: 'choir-hub',
    icon: 'groups',
    label: sharing.myChoir ? 'Abrir el coro' : 'Elegir mi coro',
    description: sharing.myChoir
      ? 'Importar la última, ver el histórico o dirigir en vivo'
      : 'Las playlists cuelgan del coro. Elígelo una vez y listo.',
    onPress: () => sharing.openSheet(sharing.myChoir ? 'home' : 'choose'),
  };
  const save: PlaylistAction | null = hasSongs
    ? {
        id: 'choir-save',
        icon: 'cloud-upload',
        label: link
          ? sharing.isSynced
            ? 'Guardada en el coro'
            : 'Guardar cambios en el coro'
          : 'Subir al coro',
        description: link
          ? sharing.isSynced
            ? `«${link.name ?? link.code}» está al día. Toca para subirla como nueva`
            : `Actualizar «${link.name ?? link.code}» o subir una nueva`
          : `${songCount} ${songCount === 1 ? 'canción' : 'canciones'} para todo el coro`,
        onPress: () => sharing.openSheet(sharing.myChoir ? 'save' : 'choose'),
      }
    : null;
  // Con cambios sin subir, guardar va lo primero: es lo que se viene a hacer.
  const coroPlaylists: PlaylistAction[] =
    save && link && !sharing.isSynced
      ? [save, hub]
      : save
        ? [hub, save]
        : [hub];
  if (sharing.myChoir) {
    // El historial también aquí: en la cabecera de la lista solo se ve con
    // canciones, y es justo cuando la lista está vacía cuando se monta.
    coroPlaylists.push({
      id: 'choir-history',
      icon: 'history',
      label: sung.enabled ? 'Ocultar lo cantado' : 'Ver lo cantado por el coro',
      description: sung.enabled
        ? 'Quita los puntos de las últimas semanas'
        : 'Puntos de las últimas 8 semanas y veces del curso en cada canción',
      onPress: () => sung.setEnabled(!sung.enabled),
    });
    coroPlaylists.push({
      id: 'share-choir-link',
      icon: 'link',
      label: 'Enlace del coro',
      description: 'Abre siempre la última: el mismo sirve todos los domingos',
      onPress: () =>
        openQr({
          title: `${sharing.myChoir!.name} · última playlist`,
          url: `${WEB_BASE_URL}/playlist?coro=${sharing.myChoir!.id}`,
        }),
    });
  }
  return coroPlaylists;
}

/** «Compartir esta lista». */
function compartirSection({
  sharing,
  hasSongs,
  offlineUrl,
  openQr,
  onShareText,
  onExportPdf,
}: PlaylistSheetInput): PlaylistAction[] {
  const link = sharing.link;
  const desktopLike =
    Platform.OS === 'web' ||
    Platform.OS === 'windows' ||
    Platform.OS === 'macos';
  const compartir: PlaylistAction[] = hasSongs
    ? [
        {
          id: 'share-text',
          icon: 'share',
          label: desktopLike
            ? 'Copiar la lista al portapapeles'
            : 'Mensaje para WhatsApp',
          description: 'Canciones con su tono y su número',
          onPress: onShareText,
        },
        {
          id: 'export-pdf',
          icon: 'picture-as-pdf',
          label: 'PDF con letra y acordes',
          onPress: onExportPdf,
        },
      ]
    : [];
  if (hasSongs && offlineUrl) {
    // Un único QR: dentro, el modal ofrece dos pestañas (con código / sin
    // conexión). Si todavía no se ha subido, la online invita a subirla.
    compartir.push({
      id: 'show-qr',
      icon: 'qr-code-2',
      label: 'Código QR',
      description: 'Para escanear con otro móvil, con o sin internet',
      onPress: () =>
        openQr({
          title: link
            ? `${link.name ?? 'Playlist'} · #${link.code}`
            : 'Compartir playlist',
          url: link ? `${WEB_BASE_URL}/playlist?p=${link.code}` : undefined,
          code: link?.code,
          offlineUrl,
          defaultMode: link ? 'online' : 'offline',
        }),
    });
  }
  return compartir;
}

/**
 * «Coro en vivo»: solo con una sesión en marcha. Para empezar una se entra
 * por el coro (la hoja) o, sin coro, por la trastienda «Con código». Aquí
 * solo se gestiona la que ya está abierta.
 */
function enVivoSection({
  sharing,
  choir,
  openQr,
  openCodeDialog,
}: PlaylistSheetInput): PlaylistAction[] {
  const enVivo: PlaylistAction[] = [];
  if (choir.mode === 'off') return enVivo;
  // La sesión puede colgar de un coro (clave = id del coro) o ser suelta
  // (clave = 4 dígitos). No es lo mismo: a una sesión de coro NO se le
  // puede cambiar el código, porque la clave *es* el coro — hacerlo la
  // desataría de él y nadie del coro la encontraría.
  const key = choir.code ?? '';
  const esCoro = isChoirId(key);
  const nombre = choir.session?.choirName ?? sharing.myChoir?.name;
  enVivo.push({
    id: 'show-qr-choir',
    icon: 'qr-code-2',
    label: 'QR de la sesión en vivo',
    description: 'Quien lo escanee entra directamente',
    onPress: () =>
      openQr({
        title: esCoro
          ? `${nombre ?? 'Coro'} · en vivo`
          : `Coro · Código ${key}`,
        url: esCoro
          ? `${WEB_BASE_URL}/coro?coro=${key}`
          : `${WEB_BASE_URL}/coro?c=${key}`,
        code: esCoro ? undefined : key,
      }),
  });
  if (!esCoro) {
    enVivo.push({
      id: 'choir-change-code',
      icon: 'edit',
      label: 'Cambiar código de la sesión',
      description: `Actual: ${key}${choir.mode === 'slave' ? ' (solo el líder puede cambiarlo)' : ''}`,
      onPress: () => openCodeDialog({ variant: 'change-code', initial: key }),
      disabled: choir.mode !== 'master',
    });
  }
  enVivo.push({
    id: 'choir-leave',
    icon: 'logout',
    label:
      choir.mode === 'master'
        ? 'Cerrar la sesión en vivo'
        : 'Salir del coro en vivo',
    variant: 'danger',
    onPress: () => choir.leave(),
  });
  return enVivo;
}

/** Trastienda: con código, sin coro. */
function conCodigoSection({
  sharing,
  choir,
  hasSongs,
  openCodeDialog,
}: PlaylistSheetInput): PlaylistAction[] {
  const link = sharing.link;
  const conCodigo: PlaylistAction[] = [
    {
      id: 'download-cloud',
      icon: 'download',
      label: 'Importar con un código',
      description: 'Los 4 dígitos que te han pasado, o escanear un QR',
      onPress: () => openCodeDialog({ variant: 'cloud-download' }),
    },
  ];
  if (hasSongs) {
    conCodigo.push({
      id: 'upload-cloud',
      icon: 'pin',
      label: 'Subir con un código',
      description: link
        ? `Sin coro. Código actual: ${link.code}`
        : 'Sin coro: solo quien tenga el código podrá importarla',
      onPress: () => openCodeDialog({ variant: 'cloud-upload' }),
    });
  }
  if (choir.mode === 'off') {
    conCodigo.push(
      {
        id: 'choir-start',
        icon: 'campaign',
        label: 'Dirigir en vivo con un código',
        description: 'Para un ensayo puntual fuera de tu coro',
        onPress: () => openCodeDialog({ variant: 'choir-start' }),
      },
      {
        id: 'choir-join',
        icon: 'headphones',
        label: 'Seguir en vivo con un código',
        description: 'Ves la canción y el tono del líder en tiempo real',
        onPress: () => openCodeDialog({ variant: 'choir-join' }),
      },
    );
  }
  return conCodigo;
}

/**
 * Cambiar el código o borrar de la nube solo tiene sentido sobre una
 * playlist que subiste tú: sobre la de otra persona sería un destrozo
 * silencioso (para eso está "actualizar", que sí pide la contraseña).
 */
function nubeSection({
  sharing,
  openCodeDialog,
  onDeleteFromCloud,
}: PlaylistSheetInput): PlaylistAction[] {
  const link = sharing.link;
  if (!link?.owned) return [];
  return [
    {
      id: 'change-cloud-code',
      icon: 'edit',
      label: 'Cambiar el código',
      description: `Ahora es ${link.code}`,
      onPress: () =>
        openCodeDialog({
          variant: 'change-code',
          initial: link.code,
        }),
    },
    {
      id: 'delete-cloud',
      icon: 'cloud-off',
      label: 'Borrar de la nube',
      description: link.choirId
        ? 'Desaparece también del histórico del coro'
        : undefined,
      variant: 'danger',
      onPress: onDeleteFromCloud,
    },
  ];
}

function archivoSection({
  hasSongs,
  onExportFile,
  onImportFile,
}: PlaylistSheetInput): PlaylistAction[] {
  const archivo: PlaylistAction[] = [];
  if (hasSongs) {
    archivo.push({
      id: 'export-file',
      icon: 'file-upload',
      label: 'Exportar archivo .mcm',
      description: 'Incluye tonos cambiados y orden personalizado',
      onPress: onExportFile,
    });
  }
  archivo.push({
    id: 'import-file',
    icon: 'file-download',
    label: 'Importar archivo .mcm',
    description: 'Puedes juntarlo con tu lista o reemplazarla',
    onPress: onImportFile,
  });
  return archivo;
}

/**
 * Para quien elige los cantos. Vivían como chips en la cabecera de la lista y
 * se comían una fila (dos con letra grande) que hace falta para ver
 * canciones; los usa poca gente. Con la lista vacía siguen a la vista
 * (`SundaySongsButton`).
 */
function domingoSection({
  sunday,
  onOpenSundayReadings,
}: PlaylistSheetInput): PlaylistAction[] {
  const sundayDay = liturgicalDayOf(sunday);
  return [
    {
      id: 'sunday-songs',
      icon: 'event',
      label: 'Cantos para el domingo',
      description: `${shortDateEs(sunday)} · ${
        sundayDay.feastName ?? sundayDay.name
      }`,
      onPress: () => openCantoral('SundaySongs', { fecha: sunday }),
    },
    {
      id: 'sunday-readings',
      icon: 'menu-book',
      label: 'Lecturas del domingo',
      description: 'Con los cantos que comparten palabras',
      onPress: onOpenSundayReadings,
    },
  ];
}

export function buildPlaylistSheetSections(
  input: PlaylistSheetInput,
): PlaylistActionSection[] {
  const link = input.sharing.link;
  // Orden por frecuencia de uso real: una sesión en vivo abierta es lo más
  // urgente; traer/guardar la del coro es lo de cada semana; el mensaje de
  // WhatsApp y el PDF, casi igual de a menudo. Lo demás es trastienda.
  return [
    { title: 'Coro en vivo', actions: enVivoSection(input) },
    { title: 'Mi coro', actions: coroSection(input) },
    { title: 'Compartir', actions: compartirSection(input) },
    { title: 'Domingo', actions: domingoSection(input) },
    { title: 'Con código', actions: conCodigoSection(input), secondary: true },
    {
      title: link ? `En la nube · #${link.code}` : 'En la nube',
      actions: nubeSection(input),
      secondary: true,
    },
    { title: 'Archivo', actions: archivoSection(input), secondary: true },
  ];
}

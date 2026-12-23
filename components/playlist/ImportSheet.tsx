/**
 * «Traer» una playlist (`15-flujos-playlists-y-directo.md`, C5): la lista de
 * mi coro a la vista, y debajo un código, un QR o un archivo. Entra SIEMPRE
 * como playlist aparte: la que tenías no se toca.
 */
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import AppTextField from '@/components/ui/AppTextField';
import SheetScrollView from '@/components/sheet/sheetScroll';
import SheetRow, { SheetError, SheetLabel } from '@/components/sheet/SheetRow';
import ChoirPicker from '@/components/playlist/ChoirPicker';
import QrScannerModal, {
  isQrScanSupported,
} from '@/components/playlist/QrScannerModal';
import { MaterialIcons } from '@/components/ui/icons';
import { useToast } from '@/contexts/AppToastContext';
import { useImportList } from '@/hooks/useImportList';
import { useListVocab } from '@/hooks/useListVocab';
import { useMyChoir } from '@/hooks/useMyChoir';
import { useTheme } from '@/hooks/useTheme';
import {
  choirPlaylists,
  fetchChoir,
  type ChoirPlaylistEntry,
} from '@/services/choirDirectoryService';
import type { Repertorio } from '@/services/repertorios';
import { openCantoral } from '@/utils/cantoralNavigation';
import { pickListFile } from '@/utils/listFiles';
import { CODE_LENGTH, isValidCode } from '@/utils/playlistCodes';
import { formatRelativeDate } from '@/utils/playlistSync';
import { displayListName } from '@/utils/vocab';
import { withTimeout } from '@/utils/withTimeout';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';

/** Las del coro que se ven de entrada; el resto, con «Ver todas». */
const SHORT_LIST = 6;
const TIMEOUT_MS = 12_000;

export default function ImportSheet({
  visible,
  onClose,
  onImported,
  scan = false,
}: {
  visible: boolean;
  onClose: () => void;
  /** Con la hoja ya cerrada (por defecto, abre la playlist). */
  onImported?: (rep: Repertorio) => void;
  /** Directa a la cámara. */
  scan?: boolean;
}) {
  const v = useListVocab();
  const { toast } = useToast();
  const bring = useImportList();
  const [scanning, setScanning] = useState(false);
  const [done, setDone] = useState<Repertorio | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'home' | 'choir'>('home');
  const [busy, setBusy] = useState<string | null>(null);
  const [toScan, setToScan] = useState(false);

  // Al abrir, desde el principio (ajuste durante el render).
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDone(null);
      setStep('home');
      setError(null);
      setBusy(null);
      if (scan && isQrScanSupported()) setScanning(true);
    }
  }

  /** Sigue abierta (lo que se trae puede tardar). */
  const open = useRef(visible);
  useEffect(() => {
    open.current = visible;
  }, [visible]);

  const finish = (rep: Repertorio) => {
    h.success();
    if (onImported) onImported(rep);
    else openCantoral('Repertorio', { id: rep.id });
  };

  /** Hace algo que trae una playlist; el fallo se dice aquí mismo. */
  const run = async (key: string, job: () => Promise<Repertorio | null>) => {
    if (busy) return;
    setBusy(key);
    setError(null);
    try {
      const rep = await job();
      if (rep && open.current) {
        setDone(rep);
        onClose();
      } else if (rep) {
        // Se ha cerrado la hoja sin esperar: ha llegado, pero no se abre sola.
        toast.show({
          variant: 'success',
          label: `«${displayListName(rep.name, v)}» ya está aquí`,
          actionLabel: 'Abrir',
          onActionPress: ({ hide }) => {
            hide();
            openCantoral('Repertorio', { id: rep.id });
          },
        });
      }
    } catch (e) {
      h.error();
      const why = bring.explain(e);
      if (open.current) setError(why);
      else toast.show({ variant: 'danger', label: why });
    } finally {
      setBusy(null);
    }
  };

  /** Lo mismo desde la cámara: la hoja ya no está, así que va en un aviso. */
  const fromCamera = async (job: () => Promise<Repertorio>) => {
    toast.show({ label: `Trayendo ${v.theOne}…` });
    try {
      finish(await job());
    } catch (e) {
      h.error();
      toast.show({ variant: 'danger', label: bring.explain(e) });
    }
  };

  return (
    <>
      <BottomSheet
        visible={visible && !scanning}
        onClose={onClose}
        title={step === 'choir' ? 'Elige tu coro' : `Traer ${v.aOne}`}
        // iOS: la cámara y la pantalla, cuando la hoja ya se ha ido.
        onCloseComplete={() => {
          if (toScan) {
            setToScan(false);
            setScanning(true);
          } else if (done) {
            setDone(null);
            finish(done);
          }
        }}
      >
        <SheetScrollView keyboardShouldPersistTaps="handled">
          {step === 'choir' ? (
            <ChoirPicker onPick={() => setStep('home')} />
          ) : visible ? (
            <Home
              busy={busy}
              error={error}
              clearError={() => setError(null)}
              onChooseChoir={() => setStep('choir')}
              onEntry={(entry, choir) =>
                void run(entry.code, () =>
                  bring.code(entry.code, { name: entry.name, choir }),
                )
              }
              onCode={(code) => void run('code', () => bring.code(code))}
              onScan={() => {
                setToScan(true);
                onClose();
              }}
              onFile={() =>
                void run('file', async () => {
                  const file = await pickListFile();
                  return file ? bring.file(file) : null;
                })
              }
            />
          ) : null}
        </SheetScrollView>
      </BottomSheet>
      <QrScannerModal
        visible={scanning}
        expected="playlist"
        onClose={() => {
          setScanning(false);
          if (scan) onClose();
        }}
        onCode={(code) => {
          setScanning(false);
          if (scan) onClose();
          void fromCamera(() => bring.code(code));
        }}
        onOffline={(payload) => {
          setScanning(false);
          if (scan) onClose();
          void fromCamera(async () => bring.offline(payload));
        }}
        onChoir={(id) => {
          setScanning(false);
          if (scan) onClose();
          void fromCamera(() => bring.latest(id));
        }}
      />
    </>
  );
}

function Home({
  busy,
  error,
  clearError,
  onChooseChoir,
  onEntry,
  onCode,
  onScan,
  onFile,
}: {
  busy: string | null;
  error: string | null;
  clearError: () => void;
  onChooseChoir: () => void;
  onEntry: (
    entry: ChoirPlaylistEntry,
    choir: { id: string; name: string },
  ) => void;
  onCode: (code: string) => void;
  onScan: () => void;
  onFile: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const { choir, isHydrated } = useMyChoir();
  const [code, setCode] = useState('');
  const [all, setAll] = useState(false);
  const { entries, failed, retry } = useChoirEntries(choir?.id);
  const shown = all ? entries : entries?.slice(0, SHORT_LIST);

  return (
    <View>
      <SheetLabel>{choir ? choir.name : 'De mi coro'}</SheetLabel>
      {!isHydrated ? null : !choir ? (
        <SheetRow
          icon="groups"
          title="Elegir mi coro"
          help="Una vez, y sus playlists salen aquí"
          strong
          more
          onPress={onChooseChoir}
        />
      ) : (
        <>
          {failed ? (
            <SheetRow
              icon="refresh"
              title="No se ha podido cargar"
              help="Toca para probar otra vez"
              onPress={retry}
            />
          ) : !entries ? (
            <ActivityIndicator style={styles.loading} color={t.accentText} />
          ) : entries.length === 0 ? (
            <Text style={styles.help}>
              Aún no tiene ninguna. Se suben desde la playlist, en «Compartir».
            </Text>
          ) : null}
          {shown?.map((e) => (
            <SheetRow
              key={e.code}
              icon="queue-music"
              title={e.name}
              help={[
                formatRelativeDate(e.updatedAt),
                `${e.songCount} ${e.songCount === 1 ? 'canción' : 'canciones'}`,
                e.by,
              ]
                .filter(Boolean)
                .join(' · ')}
              busy={busy === e.code}
              disabled={!!busy}
              onPress={() => onEntry(e, choir)}
            />
          ))}
          <View style={styles.links}>
            {entries && entries.length > SHORT_LIST && !all ? (
              <TextButton
                label={`Ver todas (${entries.length})`}
                onPress={() => setAll(true)}
                styles={styles}
              />
            ) : null}
            <TextButton
              label="Cambiar de coro"
              onPress={onChooseChoir}
              styles={styles}
            />
          </View>
        </>
      )}

      <SheetLabel>Con un código</SheetLabel>
      <View style={styles.codeRow}>
        <AppTextField
          value={code}
          onChangeText={(x) => {
            clearError();
            setCode(x.replace(/\D/g, '').slice(0, CODE_LENGTH));
          }}
          placeholder="4 cifras"
          keyboardType="number-pad"
          returnKeyType="go"
          onSubmitEditing={() => isValidCode(code) && onCode(code)}
          style={styles.flex}
          accessibilityLabel="Código de la playlist, 4 cifras"
        />
        <PressableFeedback
          onPress={() => {
            h.tap();
            onCode(code);
          }}
          isDisabled={!isValidCode(code) || !!busy}
          style={[
            styles.go,
            (!isValidCode(code) || !!busy) && styles.goDisabled,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Traer la de ese código"
        >
          <PressableFeedback.Highlight />
          {busy === 'code' ? (
            <ActivityIndicator color={t.onAccent} />
          ) : (
            <MaterialIcons name="arrow-forward" size={24} color={t.onAccent} />
          )}
        </PressableFeedback>
      </View>
      <SheetError>{error}</SheetError>

      <SheetLabel>De otra forma</SheetLabel>
      {isQrScanSupported() ? (
        <SheetRow
          icon="qr-code-scanner"
          title="Escanear un QR"
          more
          onPress={onScan}
        />
      ) : null}
      <SheetRow
        icon="folder-open"
        title="Abrir un archivo"
        help="Un .mcm que te hayan mandado"
        busy={busy === 'file'}
        disabled={!!busy}
        onPress={onFile}
      />
    </View>
  );
}

/** Las playlists de un coro, recientes primero, cada vez que se abre. */
function useChoirEntries(choirId: string | undefined) {
  const [state, setState] = useState<{
    id: string;
    entries?: ChoirPlaylistEntry[];
    failed?: boolean;
  } | null>(null);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!choirId) return;
    let gone = false;
    withTimeout(fetchChoir(choirId), TIMEOUT_MS)
      .then((c) => {
        if (!gone)
          setState({ id: choirId, entries: c ? choirPlaylists(c) : [] });
      })
      .catch((e) => {
        logger.warn('[traer] coro', e);
        if (!gone) setState({ id: choirId, failed: true });
      });
    return () => {
      gone = true;
    };
  }, [choirId, turn]);
  const retry = useCallback(() => {
    setState(null);
    setTurn((n) => n + 1);
  }, []);
  const current = state && state.id === choirId ? state : null;
  return { entries: current?.entries, failed: !!current?.failed, retry };
}

function TextButton({
  label,
  onPress,
  styles,
}: {
  label: string;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress();
      }}
      style={styles.link}
      accessibilityRole="button"
    >
      <PressableFeedback.Highlight />
      <Text style={styles.linkText}>{label}</Text>
    </PressableFeedback>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1, minWidth: 0 },
    loading: { marginVertical: spacing.lg },
    help: {
      ...typography.subhead,
      color: t.textSecondary,
      marginBottom: spacing.sm,
    },
    links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    link: {
      minHeight: TouchTarget.min,
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    linkText: { ...typography.button, color: t.accentText },
    codeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    go: {
      width: TouchTarget.live,
      height: TouchTarget.live,
      borderRadius: radii.pillFull,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.accent,
      overflow: 'hidden',
    },
    goDisabled: { opacity: 0.45 },
  });

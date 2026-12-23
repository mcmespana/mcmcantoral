/**
 * «Compartir» (`15-flujos-playlists-y-directo.md` §4): todo lo que hace que
 * una lista salga de este aparato, en una hoja y en este orden: el coro, el
 * evento (quien administra) y mandarla (enlace, mensaje, PDF, archivo).
 *
 * Subirla se pide una vez; a partir de ahí los cambios suben solos
 * (`components/RepertoriosSync.tsx`), así que aquí no hay «actualizar».
 *
 * Lo que abre otra ventana (QR, PDF, la hoja del sistema) espera a que esta
 * se haya ido: iOS no presenta un Modal encima de otro.
 */
import React, { useRef, useState } from 'react';
import BottomSheet from '@/components/BottomSheet';
import AdminCodeSheet from '@/components/AdminCodeSheet';
import SheetScrollView from '@/components/sheet/sheetScroll';
import SheetRow, { SheetError, SheetLabel } from '@/components/sheet/SheetRow';
import ChoirPicker from '@/components/playlist/ChoirPicker';
import ExportPdfModal, {
  type PdfExportConfig,
} from '@/components/playlist/ExportPdfModal';
import {
  ChoirSection,
  CodeStep,
  EventSection,
  PasswordStep,
  TakenStep,
} from '@/components/playlist/ShareSections';
import ShareQrModal from '@/components/playlist/ShareQrModal';
import { useToast } from '@/contexts/AppToastContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { invalidateChoirHistory } from '@/hooks/useChoirHistory';
import { useWho } from '@/hooks/useListSync';
import { useListVocab } from '@/hooks/useListVocab';
import { useMyChoir, type MyChoir } from '@/hooks/useMyChoir';
import type { useEventPlace } from '@/hooks/useEventPlace';
import { choirPlaylists, fetchChoir } from '@/services/choirDirectoryService';
import {
  isSong,
  listSync,
  repertoriosStore,
  type Repertorio,
  type RepertorioSongItem,
  type SyncResult,
} from '@/services/repertorios';
import { tramoTamano } from '@/constants/analyticsEvents';
import { trackEvent } from '@/utils/analytics';
import type { SongEntry } from '@/utils/filterSongsData';
import { h } from '@/utils/haptics';
import { printList, saveListFile } from '@/utils/listFiles';
import {
  choirUrl,
  listFileContent,
  listMessage,
  offlineListUrl,
  playlistUrl,
  sharedSongs,
} from '@/utils/listShare';
import { logger } from '@/utils/logger';
import { buildPlaylistPdfHtml } from '@/utils/playlistPdfHtml';
import { shareText } from '@/utils/shareText';
import { foldForSearch } from '@/utils/songTags';
import { displayListName } from '@/utils/vocab';
import { withTimeout } from '@/utils/withTimeout';

const TIMEOUT_MS = 12_000;

type Step =
  | { t: 'home' }
  | { t: 'choir' }
  /** En el coro ya hay una que se llama igual. */
  | { t: 'taken'; code: string; choir: MyChoir }
  /** Cambiar la de otra persona. */
  | { t: 'password' }
  | { t: 'code' };

const HOME: Step = { t: 'home' };

export default function ShareSheet({
  visible,
  onClose,
  rep,
  isEvent,
  place,
  findSong,
}: {
  visible: boolean;
  onClose: () => void;
  rep: Repertorio;
  /** De un evento (o su copia de trabajo): solo se manda, no se sube. */
  isEvent: boolean;
  place: ReturnType<typeof useEventPlace>;
  findSong: (it: RepertorioSongItem) => SongEntry | undefined;
}) {
  const v = useListVocab();
  const { toast } = useToast();
  const { settings } = useSettings();
  const { isAdmin, lapsed } = useAdminStatus();
  const { choir } = useMyChoir();
  const who = useWho();
  const { data } = useCatalogSongs({ raw: true });
  const [step, setStep] = useState<Step>(HOME);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [qr, setQr] = useState(false);
  const [pdf, setPdf] = useState(false);
  const [askCode, setAskCode] = useState(false);
  /** Lo que toca cuando la hoja se ha ido del todo. */
  const next = useRef<(() => void) | null>(null);

  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setStep(HOME);
      setError(null);
      setBusy(null);
    }
  }

  const name = displayListName(rep.name, v);
  const link = isEvent ? null : (rep.link ?? null);
  const count = rep.items.filter(isSong).length;

  const after = (job: () => void) => {
    next.current = job;
    onClose();
  };
  const counted = () =>
    trackEvent('playlist_usada', {
      accion: 'compartida',
      tamano: tramoTamano(count),
    });

  /** Hace algo con la nube y dice aquí mismo si no ha salido. */
  const run = async (key: string, job: () => Promise<unknown>) => {
    if (busy) return false;
    setBusy(key);
    setError(null);
    try {
      await job();
      h.success();
      return true;
    } catch (e) {
      logger.warn(`[compartir] ${key}`, e);
      h.error();
      const msg = String((e as Error)?.message ?? e);
      setError(
        /timeout|network|offline|disconnected/i.test(msg)
          ? 'No hay conexión. Prueba otra vez en un momento.'
          : (e as { code?: string })?.code || !msg
            ? 'No ha salido. Prueba otra vez.'
            : msg,
      );
      return false;
    } finally {
      setBusy(null);
    }
  };

  /** Un resultado de `listSync` que no es «hecho», dicho. */
  const settle = (r: SyncResult) => {
    if (r === 'offline') throw new Error('timeout');
    if (r === 'error') throw new Error('');
    // `conflict`: lo cuenta la línea de estado, con sus dos salidas.
    const id = repertoriosStore.get(rep.id)?.link?.choirId;
    if (r === 'ok' && id) invalidateChoirHistory(id);
  };

  const upload = (opts: Parameters<typeof listSync.upload>[2] = {}) =>
    run('upload', async () => {
      settle(await listSync.upload(rep.id, who, opts));
      setStep(HOME);
      counted();
    });

  /** Subirla a un coro: si ya hay una con ese nombre, se pregunta. */
  const uploadTo = async (to: MyChoir) => {
    if (link?.owned) return void upload({ choir: to });
    await run('upload', async () => {
      const remote = await withTimeout(fetchChoir(to.id), TIMEOUT_MS);
      const same = remote
        ? choirPlaylists(remote).find(
            (e) => foldForSearch(e.name) === foldForSearch(name),
          )
        : undefined;
      if (same) return setStep({ t: 'taken', code: same.code, choir: to });
      settle(await listSync.upload(rep.id, who, { choir: to, asNew: !!link }));
      setStep(HOME);
      counted();
    });
  };

  const message = () =>
    after(() => {
      counted();
      void shareText(
        listMessage(name, sharedSongs(rep, findSong), {
          notation: settings.notation,
          code: link?.code,
        }),
        {
          notify: (label) => toast.show({ label }),
          copiedLabel: 'Copiada: pégala donde quieras',
          copyOnDesktop: true,
        },
      );
    });

  const file = () =>
    after(() => {
      counted();
      saveListFile(name, listFileContent({ ...rep, name }, Date.now())).catch(
        (e) => {
          logger.warn('[compartir] archivo', e);
          toast.show({
            variant: 'danger',
            label: 'No se ha podido crear el archivo',
          });
        },
      );
    });

  const makePdf = async (cfg: PdfExportConfig) => {
    try {
      const ok = await printList(
        cfg.playlistName,
        buildPlaylistPdfHtml({
          ...cfg,
          songs: sharedSongs(rep, findSong),
          notation: settings.notation,
          // El estribillo y los números, como los tiene en la app.
          chorusStyle: settings.chorusStyle,
          chorusLabel: settings.chorusLabel,
          verseNumbers: settings.verseNumbers,
        }),
      );
      if (!ok)
        toast.show({ label: 'Permite las ventanas emergentes para el PDF' });
      else counted();
    } catch (e) {
      logger.warn('[compartir] pdf', e);
      toast.show({ variant: 'danger', label: 'No se ha podido hacer el PDF' });
    }
    setPdf(false);
  };

  const title =
    step.t === 'choir'
      ? 'Elige tu coro'
      : step.t === 'code'
        ? 'Cambiar el código'
        : step.t === 'home'
          ? `Compartir «${name}»`
          : name;

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={onClose}
        title={title}
        onCloseComplete={() => {
          const job = next.current;
          next.current = null;
          job?.();
        }}
      >
        <SheetScrollView keyboardShouldPersistTaps="handled">
          {step.t === 'choir' ? (
            <ChoirPicker
              onPick={(c) => {
                setStep(HOME);
                void uploadTo(c);
              }}
            />
          ) : step.t === 'taken' ? (
            <TakenStep
              name={name}
              choir={step.choir.name}
              busy={!!busy}
              onReplace={() => {
                // Se sigue en ese código: el coro no ve dos iguales.
                repertoriosStore.update(rep.id, (r) => ({
                  ...r,
                  link: {
                    code: step.code,
                    choirId: step.choir.id,
                    choirName: step.choir.name,
                    signature: '',
                    syncedAt: 0,
                    owned: false,
                  },
                }));
                void upload({ choir: step.choir, force: true });
              }}
              onApart={() => void upload({ choir: step.choir, asNew: true })}
              onBack={() => setStep(HOME)}
            />
          ) : step.t === 'password' ? (
            <PasswordStep
              where={link?.choirName ?? `el código ${link?.code}`}
              busy={!!busy}
              onOk={() => void upload({ force: true })}
              onBack={() => setStep(HOME)}
            />
          ) : step.t === 'code' && link ? (
            <CodeStep
              code={link.code}
              busy={!!busy}
              onSave={(code) =>
                void run('code', async () => {
                  await listSync.changeCode(rep.id, code);
                  setStep(HOME);
                })
              }
              onBack={() => setStep(HOME)}
            />
          ) : (
            <>
              {isEvent ? null : (
                <ChoirSection
                  rep={rep}
                  choir={choir}
                  empty={count === 0}
                  busy={busy}
                  onUpload={(to) => void uploadTo(to)}
                  onRetry={() => void upload()}
                  onKeepMine={() => void upload({ force: true })}
                  onTakeTheirs={() =>
                    void run('pull', async () =>
                      settle(await listSync.pull(rep.id, who, { force: true })),
                    )
                  }
                  onPushChanges={() => setStep({ t: 'password' })}
                  onChooseChoir={() => setStep({ t: 'choir' })}
                />
              )}
              <EventSection
                place={place}
                busy={busy}
                canManage={isAdmin || lapsed}
                onPut={() => {
                  if (!isAdmin) return after(() => setAskCode(true));
                  void run('event', () => place.put());
                }}
                onRemove={() =>
                  void run('event', async () => {
                    if (await place.takeOut()) onClose();
                  })
                }
              />
              <SheetError>{error}</SheetError>
              <SheetLabel>Mandarla</SheetLabel>
              <SheetRow
                icon="qr-code-2"
                title="Enlace y QR"
                help={
                  link
                    ? `Código ${link.code}`
                    : 'Para que la abran desde su móvil, también sin internet'
                }
                more
                disabled={!count}
                onPress={() => after(() => setQr(true))}
              />
              <SheetRow
                icon="chat-bubble-outline"
                title="Enviar en un mensaje"
                help="Las canciones con su tono, para WhatsApp"
                disabled={!count}
                onPress={message}
              />
              <SheetRow
                icon="picture-as-pdf"
                title="PDF para imprimir"
                more
                disabled={!count}
                onPress={() => after(() => setPdf(true))}
              />
              <SheetRow
                icon="description"
                title="Archivo"
                help="Un .mcm que se abre con la app"
                disabled={!count}
                onPress={file}
              />
              {link?.owned ? (
                <>
                  <SheetLabel>Lo subido</SheetLabel>
                  {link.choirId ? (
                    <SheetRow
                      icon="link"
                      title="Enlace fijo del coro"
                      help="Abre siempre su última playlist"
                      onPress={() =>
                        after(
                          () =>
                            void shareText(choirUrl(link.choirId!), {
                              notify: (label) => toast.show({ label }),
                              copiedLabel: 'Enlace copiado',
                              copyOnDesktop: true,
                            }),
                        )
                      }
                    />
                  ) : null}
                  <SheetRow
                    icon="pin"
                    title="Cambiar el código"
                    help={`Ahora es ${link.code}`}
                    more
                    onPress={() => setStep({ t: 'code' })}
                  />
                  <SheetRow
                    icon="cloud-off"
                    title={
                      link.choirName
                        ? `Quitar de ${link.choirName}`
                        : 'Quitar de la nube'
                    }
                    help="Aquí se queda como está"
                    destructive
                    busy={busy === 'down'}
                    onPress={() =>
                      void run('down', async () => {
                        await listSync.takeDown(rep.id);
                        if (link.choirId) invalidateChoirHistory(link.choirId);
                      })
                    }
                  />
                </>
              ) : null}
            </>
          )}
          {step.t === 'home' ? null : <SheetError>{error}</SheetError>}
        </SheetScrollView>
      </BottomSheet>
      {qr ? (
        <ShareQrModal
          visible
          title={name}
          url={link ? playlistUrl(link.code) : undefined}
          code={link?.code}
          offlineUrl={offlineListUrl(rep, data)}
          defaultMode={link ? 'online' : 'offline'}
          onRequestUpload={
            isEvent || link
              ? undefined
              : () => void listSync.upload(rep.id, who).then(counted)
          }
          onClose={() => setQr(false)}
        />
      ) : null}
      {pdf ? (
        <ExportPdfModal
          visible
          initialName={name}
          songCount={count}
          defaultCompact={settings.compactView}
          onClose={() => setPdf(false)}
          onSubmit={makePdf}
        />
      ) : null}
      <AdminCodeSheet
        visible={askCode}
        onClose={() => setAskCode(false)}
        onDone={() => void place.put()}
      />
    </>
  );
}

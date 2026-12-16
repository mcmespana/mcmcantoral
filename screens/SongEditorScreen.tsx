/**
 * Editor de canciones dentro de la app. Solo para administradores
 * (`users/<uid>/isAdmin`, `hooks/useAdminStatus.ts`). Sustituye al panel
 * secreto de la contraseña.
 *
 * Cuatro pestañas y nada más:
 *  - **Acordes**: la letra con los acordes en pastillas; se tocan, se
 *    arrastran, se cambian (`components/song-editor/ChordGrid.tsx`).
 *  - **Texto**: el ChordPro tal cual, para lo que no sea mover un acorde.
 *  - **Datos**: título, autor, tono, cejilla y lo multimedia.
 *  - **Vista**: como se verá en el cantoral. Con ancho de sobra (iPad en
 *    horizontal, ≥ `DOCK_MIN_WIDTH`) no es pestaña: va siempre al lado y se
 *    pone al día sola mientras escribes.
 *
 * Canción nueva (`?nueva=1`): de una foto (la lee la IA del cantoral), de un
 * texto pegado o en blanco; después es el mismo editor.
 *
 * Guardar: `services/songEditorService.ts`. Detalle en
 * `docs/funcionalidades/EDITOR_CANCIONES.md` (raíz del monorepo).
 */
import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableFeedback } from 'heroui-native';
import SongDisplay from '@/components/SongDisplay';
import ChordGrid, {
  chordIndexAfterEdit,
  replaceBodyLine,
  type ChordRef,
} from '@/components/song-editor/ChordGrid';
import ChordProTextEditor, {
  ChordProHelpers,
} from '@/components/song-editor/ChordProTextEditor';
import ChordPickerSheet from '@/components/song-editor/ChordPickerSheet';
import AbcComposerSheet from '@/components/song-editor/AbcComposerSheet';
import { placeAbcBlock } from '@/utils/abcCompose';
import NewSongStart from '@/components/song-editor/NewSongStart';
import SongDataForm from '@/components/song-editor/SongDataForm';
import SavedPanel, {
  OutboxNotice,
  useOutboxCount,
} from '@/components/song-editor/SavedPanel';
import EmptyState from '@/components/ui/EmptyState';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { MaterialIcons } from '@/components/ui/icons';
import { KeyPillColors, themeColors } from '@/constants/colors';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useToast } from '@/contexts/AppToastContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { useRepeatPress } from '@/hooks/useRepeatPress';
import { useSongProcessor } from '@/hooks/useSongProcessor';
import { useTheme } from '@/hooks/useTheme';
import {
  EditorApiError,
  createSong,
  fetchEditorStatus,
  saveSongEdition,
  type EditorStatus,
  type SaveResult,
} from '@/services/songEditorService';
import { cantoralHeaderTint } from '@/utils/cantoralHeader';
import { convertChord } from '@/utils/chordNotation';
import { confirmAsync } from '@/utils/confirmDialog';
import type { SongEntry } from '@/utils/filterSongsData';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import {
  addChord,
  buildEdition,
  chordsUsed,
  cleanLinks,
  composeSongContent,
  moveChord,
  normalizeTags,
  parseEditorLine,
  removeChord,
  renameChord,
  serializeEditorLine,
  splitSongHeader,
  type MediaLink,
  type SongSnapshot,
} from '@/utils/songEditor';
import { lintChordPro } from '@/utils/chordProLint';
import { bodyLineOf } from '@/utils/songEditorFocus';
import { DOCK_MIN_WIDTH } from '@/utils/songWorkspace';
import { stripSongNumber } from '@/utils/songUtils';
import { toYouTubeEmbedUrl } from '@/utils/youtube';

type Tab = 'chords' | 'text' | 'data' | 'preview';
const TABS = [
  { value: 'chords' as const, label: 'Acordes' },
  { value: 'text' as const, label: 'Texto' },
  { value: 'data' as const, label: 'Datos' },
  { value: 'preview' as const, label: 'Vista' },
];

/** Lo que tarda la vista de al lado en ponerse al día tras dejar de escribir. */
const PREVIEW_DEBOUNCE_MS = 350;

/** Cambia una línea de letra con `fn`; si no es letra, la deja como está. */
function editLineIn(
  body: string,
  lineIndex: number,
  fn: (line: LyricsLine) => LyricsLine,
): string {
  const parsed = parseEditorLine(body.split('\n')[lineIndex] ?? '');
  if (parsed.kind !== 'lyrics') return body;
  return replaceBodyLine(body, lineIndex, serializeEditorLine(fn(parsed)));
}
type LyricsLine = Extract<
  ReturnType<typeof parseEditorLine>,
  { kind: 'lyrics' }
>;

const EMPTY: SongSnapshot = {
  title: '',
  author: '',
  key: '',
  capo: 0,
  info: '',
  content: '',
  album: '',
  source: '',
  rhythm: '',
  liturgicalTime: '',
  videoEmbed: '',
  youtubeLinks: [],
  audioLinks: [],
  spotifyLinks: [],
  driveLinks: [],
  otherLinks: [],
  tags: [],
};

function snapshotOf(song: SongEntry): SongSnapshot {
  const raw = song as SongEntry & {
    spotifyLinks?: MediaLink[];
    driveLinks?: MediaLink[];
    otherLinks?: MediaLink[];
  };
  return {
    // En el catálogo el título lleva delante el número del fichero («03.
    // Parenostre»): lo pone el generador del cantoral, no es parte del título.
    title: stripSongNumber(song.title ?? ''),
    author: song.author ?? '',
    key: song.key ?? '',
    capo: Number(song.capo) || 0,
    info: song.info ?? '',
    content: song.content ?? '',
    album: song.album ?? '',
    source: song.source ?? '',
    rhythm: song.rhythm ?? '',
    liturgicalTime: song.liturgicalTime ?? '',
    videoEmbed: song.videoEmbed ?? '',
    youtubeLinks: cleanLinks(song.youtubeLinks),
    audioLinks: cleanLinks(song.audioLinks),
    spotifyLinks: cleanLinks(raw.spotifyLinks),
    driveLinks: cleanLinks(raw.driveLinks),
    otherLinks: cleanLinks(raw.otherLinks),
    tags: normalizeTags(song.tags),
  };
}

export default function SongEditorScreen() {
  const params = useLocalSearchParams<{
    filename?: string;
    firebaseCategory?: string;
    nueva?: string;
    /** Línea del ChordPro (`data-line` de la hoja) que se viene a corregir. */
    line?: string;
  }>();
  const isNew = params.nueva === '1';
  const navigation = useNavigation();
  const isDark = useColorScheme() === 'dark';
  const theme = themeColors(isDark);
  const roles = useTheme();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  // iPad en horizontal: la vista previa al lado, siempre a la vista.
  const wide = useWindowDimensions().width >= DOCK_MIN_WIDTH;
  const { toast } = useToast();
  const { settings } = useSettings();
  const notation = settings.notation;
  const admin = useAdminStatus();

  const { data, loading: catalogLoading } = useCatalogSongs({ raw: true });
  const original = useMemo<SongSnapshot | null>(() => {
    if (isNew) return EMPTY;
    const cat = params.firebaseCategory
      ? data?.[params.firebaseCategory]
      : undefined;
    const song = cat?.songs?.find((s) => s?.filename === params.filename);
    return song ? snapshotOf(song) : null;
  }, [data, params.firebaseCategory, params.filename, isNew]);
  // El catálogo ya está y la canción no: un enlace viejo o una canción que
  // han movido. Sin esto, la rueda de carga no se iba nunca.
  const notFound = !isNew && !catalogLoading && !original;

  // El borrador nace de la canción la primera vez que llega y ya no se pisa
  // (si otro la cambia mientras tanto, manda lo que hay en pantalla).
  const [draft, setDraft] = useState<SongSnapshot | null>(null);
  const [body, setBody] = useState('');
  const [started, setStarted] = useState(!isNew);
  if (draft === null && original) {
    setDraft(original);
    setBody(splitSongHeader(original.content).body);
  }

  // Desde la hoja (toque largo → «Corregir los acordes»): la línea va
  // marcada en Acordes y el scroll la trae a la vista (una vez).
  const focusLine = original ? bodyLineOf(original.content, params.line) : null;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const focusAt = useRef({ grid: -1, line: -1, done: false });
  const scrollToFocus = (part?: { grid?: number; line?: number }) => {
    const f = Object.assign(focusAt.current, part);
    if (f.done || f.grid < 0 || f.line < 0) return;
    f.done = true;
    scrollRef.current?.scrollTo({
      y: Math.max(0, f.grid + f.line - spacing.xl * 3),
      animated: true,
    });
  };

  const [tab, setTab] = useState<Tab>('chords');
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<ChordRef | null>(null);
  const [composer, setComposer] = useState(false);
  const [picker, setPicker] = useState<
    | { mode: 'add'; line: number; pos: number }
    | { mode: 'rename'; ref: ChordRef }
    | null
  >(null);
  /** `undefined` mientras se pregunta; `null` si el cantoral no contesta. */
  const [status, setStatus] = useState<EditorStatus | null | undefined>();
  const [triedSave, setTriedSave] = useState(false);
  // Dónde está el cursor en Texto: los atajos insertan ahí.
  const caret = useRef<{ start: number; end: number } | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [tagsText, setTagsText] = useState<string | null>(null);
  const [done, setDone] = useState<SaveResult | null>(null);
  const pending = useOutboxCount();

  useEffect(() => {
    if (!admin.isAdmin) return;
    let alive = true;
    void fetchEditorStatus().then((s) => alive && setStatus(s));
    return () => {
      alive = false;
    };
  }, [admin.isAdmin]);

  const current = useMemo<SongSnapshot | null>(() => {
    if (!draft) return null;
    return {
      ...draft,
      title: draft.title.trim(),
      videoEmbed: toYouTubeEmbedUrl(draft.videoEmbed),
      content: composeSongContent(draft, body),
    };
  }, [draft, body]);

  const edition = useMemo(() => {
    if (!original || !current || isNew) return null;
    // El contenido se compara ya recompuesto, para que quitar un salto de
    // línea de la cabecera no cuente como cambio.
    const before = {
      ...original,
      content: composeSongContent(
        original,
        splitSongHeader(original.content).body,
      ),
    };
    const out = buildEdition(before, current);
    if ('contentNew' in out.changes) out.changes.contentOld = original.content;
    return out;
  }, [original, current, isNew]);
  const dirty = isNew
    ? started && body.trim().length > 0
    : !!edition && Object.keys(edition.changes).length > 0;

  const used = useMemo(() => chordsUsed(body), [body]);
  const lintCount = useMemo(() => lintChordPro(body).length, [body]);

  const save = async () => {
    if (!current || saving) return;
    if (!current.title) {
      setTriedSave(true);
      setTab('data');
      toast.show({ variant: 'danger', label: 'Falta el título' });
      return;
    }
    setSaving(true);
    try {
      let res: SaveResult;
      if (isNew) {
        if (!category) {
          setTab('data');
          toast.show({ variant: 'danger', label: 'Elige la categoría' });
          return;
        }
        res = await createSong({
          category,
          title: current.title,
          artist: current.author,
          key: current.key,
          capo: current.capo,
          content: current.content,
        });
      } else {
        if (!edition || !params.filename || !params.firebaseCategory) return;
        res = await saveSongEdition({
          filename: params.filename,
          category: params.firebaseCategory,
          title: current.title,
          changes: edition.changes,
          fields: edition.fields,
        });
      }
      h.formSuccess();
      setDone(res);
    } catch (e) {
      logger.error('song editor: save', e);
      toast.show({
        variant: 'danger',
        label:
          e instanceof EditorApiError || e instanceof Error
            ? e.message
            : 'No se ha podido guardar',
      });
    } finally {
      setSaving(false);
    }
  };

  const close = async () => {
    if (dirty && !done) {
      const ok = await confirmAsync({
        title: '¿Salir sin guardar?',
        message: 'Se perderán los cambios de esta canción.',
        confirmLabel: 'Salir',
        destructive: true,
      });
      if (!ok) return;
    }
    router.back();
  };

  // «Guardar» solo cuando hay algo que guardar y quien puede: ni al elegir de
  // dónde sale una canción nueva, ni sin cuenta de administrador.
  const canSave =
    admin.isAdmin && !!draft && !notFound && (!isNew || started) && !done;

  useLayoutEffect(() => {
    const tint = cantoralHeaderTint(isDark);
    navigation.setOptions({
      title: isNew ? 'Nueva canción' : 'Editar canción',
      headerLeft: () => (
        <PressableFeedback
          onPress={() => void close()}
          hitSlop={10}
          style={styles.headerBtn}
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
        >
          <MaterialIcons name="close" size={24} color={tint} />
        </PressableFeedback>
      ),
      headerRight: () =>
        !canSave ? null : saving ? (
          <ActivityIndicator color={tint} />
        ) : (
          <PressableFeedback
            onPress={() => void save()}
            isDisabled={!dirty}
            hitSlop={10}
            style={[styles.headerBtn, !dirty && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel="Guardar"
          >
            <Text style={[styles.headerSave, { color: tint }]}>Guardar</Text>
          </PressableFeedback>
        ),
    });
    // `save` y `close` leen el estado de este render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    navigation,
    isDark,
    dirty,
    saving,
    isNew,
    current,
    edition,
    category,
    canSave,
  ]);

  // ── Acorde seleccionado ──
  const lines = useMemo(() => body.split('\n'), [body]);
  const selLine = selected ? parseEditorLine(lines[selected.line] ?? '') : null;
  const selChord =
    selected && selLine?.kind === 'lyrics'
      ? selLine.chords[selected.index]
      : undefined;

  /**
   * Cambia la línea del acorde y deja elegido ESE acorde: al pasar por encima
   * de otro, el `.cho` los reordena y la selección ya no saltaba al vecino.
   */
  const editChord = (
    lineIndex: number,
    fn: (line: LyricsLine) => { line: LyricsLine; order: number },
  ) => {
    const parsed = parseEditorLine(lines[lineIndex] ?? '');
    if (parsed.kind !== 'lyrics') return;
    const out = fn(parsed);
    const raw = serializeEditorLine(out.line);
    setBody((b) => replaceBodyLine(b, lineIndex, raw));
    setSelected({
      line: lineIndex,
      index: chordIndexAfterEdit(out.line, out.order),
    });
  };

  const nudge = (delta: number) => () => {
    if (!selected || !selChord || selLine?.kind !== 'lyrics') return false;
    const next = selChord.pos + delta;
    if (next < 0 || next > selLine.lyrics.length) {
      h.limit();
      return false;
    }
    h.select();
    editChord(selected.line, (l) => ({
      line: moveChord(l, selected.index, next),
      order: selected.index,
    }));
    return true;
  };

  /** Quitar es un toque: se puede deshacer desde el aviso. */
  const removeSelected = () => {
    if (!selected || !selChord) return;
    const { line } = selected;
    const chord = selChord;
    h.remove();
    setBody((b) => editLineIn(b, line, (l) => removeChord(l, selected.index)));
    setSelected(null);
    toast.show({
      label: `Acorde ${convertChord(chord.name, notation)} quitado`,
      actionLabel: 'Deshacer',
      onActionPress: ({ hide }) => {
        h.add();
        setBody((b) =>
          editLineIn(b, line, (l) => addChord(l, chord.pos, chord.name)),
        );
        hide();
      },
    });
  };

  /** Atajo de Texto: donde está el cursor (al final de su línea) o al final. */
  const insertSnippet = (snippet: string) => {
    const at = caret.current?.end;
    setBody((b) => {
      if (at === undefined || at > b.length) {
        return `${b.trimEnd()}${snippet}`;
      }
      const lineEnd = b.indexOf('\n', at);
      const end = lineEnd === -1 ? b.length : lineEnd;
      const piece = snippet.replace(/\n+$/, '');
      caret.current = { start: end + piece.length, end: end + piece.length };
      return b.slice(0, end) + piece + b.slice(end);
    });
  };
  const left = useRepeatPress(nudge(-1), { intervalMs: 70 });
  const right = useRepeatPress(nudge(1), { intervalMs: 70 });

  // ── Vista previa ──
  // En el iPad va al lado y se pone al día al dejar de teclear, no en cada
  // letra (repintar la hoja entera a cada pulsación se notaría).
  const activeTab: Tab = wide && tab === 'preview' ? 'chords' : tab;
  const liveContent = wide ? (current?.content ?? null) : null;
  const [sideContent, setSideContent] = useState<string | null>(null);
  useEffect(() => {
    if (liveContent === null) return;
    const id = setTimeout(
      () => setSideContent(liveContent),
      sideContent === null ? 0 : PREVIEW_DEBOUNCE_MS,
    );
    return () => clearTimeout(id);
    // `sideContent` solo decide si la primera vez espera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveContent]);
  const preview = useSongProcessor({
    originalChordPro: wide
      ? sideContent
      : tab === 'preview' && current
        ? current.content
        : null,
    currentTranspose: 0,
    chordsVisible: true,
    currentFontSizeEm: settings.fontSize,
    currentFontFamily: settings.fontFamily,
    notation,
    author: current?.author,
    key: current?.key,
    capo: current?.capo,
    isDark,
  });

  if (!admin.loading && !admin.isAdmin) {
    return (
      <EmptyState
        icon="lock"
        title="Solo para quien cuida el cantoral"
        subtitle="Para editar canciones hace falta una cuenta de administrador."
      />
    );
  }
  if (done) {
    return (
      <SavedPanel result={done} isNew={isNew} onClose={() => router.back()} />
    );
  }
  if (notFound) {
    return (
      <EmptyState
        icon="search-off"
        title="No encuentro esta canción"
        subtitle="Puede que la hayan movido o quitado del cantoral."
        actionLabel="Volver"
        onAction={() => router.back()}
        accentColor={theme.link}
      />
    );
  }
  if (!draft) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator color={theme.link} />
      </View>
    );
  }

  if (isNew && !started) {
    return (
      <NewSongStart
        status={status}
        onReady={(title, cho, cat) => {
          const split = splitSongHeader(cho);
          const parsedTitle =
            split.header
              .map((l) => l.match(/\{\s*(?:title|t)\s*:\s*(.*?)\s*\}/i)?.[1])
              .find(Boolean) ?? title;
          const get = (name: string) =>
            split.header
              .map(
                (l) =>
                  l.match(
                    new RegExp(`\\{\\s*${name}\\s*:\\s*(.*?)\\s*\\}`, 'i'),
                  )?.[1],
              )
              .find(Boolean) ?? '';
          setDraft({
            ...EMPTY,
            title: parsedTitle,
            author: get('(?:artist|author)'),
            key: get('key'),
            capo: Number(get('capo')) || 0,
          });
          setBody(split.body);
          if (cat) {
            const hit = status?.categories.find(
              (c) => c.title === cat || c.key === cat || c.letter === cat,
            );
            if (hit) setCategory(hit.key);
          }
          setStarted(true);
          setTab(cho.trim() ? 'chords' : 'text');
        }}
      />
    );
  }

  const set = <K extends keyof SongSnapshot>(k: K, v: SongSnapshot[K]) =>
    setDraft((d) => (d ? { ...d, [k]: v } : d));

  const tabs = (wide ? TABS.filter((t) => t.value !== 'preview') : TABS).map(
    (t) =>
      // Con avisos, «Texto» lleva el icono; cuántos son, se ve dentro. Sin
      // cifra en la pestaña: cambiaba a cada tecla.
      t.value === 'text' && lintCount > 0
        ? { ...t, icon: 'error-outline' as const }
        : t,
  );

  const sheet = (
    <SongDisplay
      songHtml={preview.songHtml}
      isLoading={preview.isLoadingSong}
      styleState={preview.styleState}
      docKey="editor-preview"
      fullBleed
      topInset={0}
    />
  );

  const editor = (
    <>
      <View style={styles.tabs}>
        <SegmentedControl
          options={tabs}
          value={activeTab}
          onChange={(t) => {
            setSelected(null);
            setTab(t);
          }}
          accessibilityLabel={
            lintCount > 0
              ? `Qué editar. Texto tiene ${lintCount === 1 ? 'un aviso' : `${lintCount} avisos`}`
              : 'Qué editar'
          }
        />
      </View>

      <OutboxNotice count={pending} />

      {activeTab === 'preview' ? (
        sheet
      ) : (
        <ScrollView
          // Cada pestaña empieza arriba (Datos ya no abre a media ficha).
          key={activeTab}
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + spacing.xl * 3 },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          // Los atajos de Texto se quedan arriba mientras bajas por la letra.
          stickyHeaderIndices={activeTab === 'text' ? [0] : undefined}
        >
          {activeTab === 'chords' &&
            (body.trim() ? (
              <>
                <Text style={[styles.hint, { color: theme.textSecondary }]}>
                  {focusLine !== null
                    ? 'La línea que tocaste va marcada. '
                    : ''}
                  Toca una sílaba para poner un acorde; arrastra uno para
                  moverlo.
                </Text>
                <View
                  onLayout={(e) =>
                    scrollToFocus({ grid: e.nativeEvent.layout.y })
                  }
                >
                  <ChordGrid
                    body={body}
                    onChange={setBody}
                    notation={notation}
                    selected={selected}
                    onSelect={setSelected}
                    onAddAt={(line, pos) =>
                      setPicker({ mode: 'add', line, pos })
                    }
                    focusLine={focusLine}
                    onFocusLayout={(y) => scrollToFocus({ line: y })}
                    songKey={draft.key}
                    capo={Number(draft.capo) || 0}
                  />
                </View>
              </>
            ) : (
              <EmptyState
                icon="notes"
                title="Aún no hay letra"
                subtitle="Escríbela o pégala en Texto."
                actionLabel="Ir a Texto"
                onAction={() => setTab('text')}
                accentColor={theme.link}
              />
            ))}

          {activeTab === 'text'
            ? [
                <View
                  key="helpers"
                  style={[styles.sticky, { backgroundColor: theme.background }]}
                >
                  <ChordProHelpers
                    onInsert={insertSnippet}
                    onScore={() => setComposer(true)}
                  />
                </View>,
                <ChordProTextEditor
                  key="editor"
                  value={body}
                  onChange={setBody}
                  onSelectionChange={(sel) => {
                    caret.current = sel;
                  }}
                />,
              ]
            : null}

          {activeTab === 'data' && (
            <SongDataForm
              draft={draft}
              set={set}
              isNew={isNew}
              status={status}
              category={category}
              onCategory={setCategory}
              showTitleError={triedSave}
              tagsText={tagsText}
              onTagsText={setTagsText}
            />
          )}
        </ScrollView>
      )}

      {/* Barra del acorde elegido: cambiarlo (tocándolo), moverlo letra a
          letra o quitarlo. */}
      {activeTab === 'chords' && selected && selChord && (
        <View
          style={[
            styles.bar,
            {
              backgroundColor: theme.card,
              borderTopColor: theme.separator,
              paddingBottom: insets.bottom + spacing.sm,
            },
          ]}
        >
          <PressableFeedback
            onPress={() => setPicker({ mode: 'rename', ref: selected })}
            style={[
              styles.barChord,
              {
                backgroundColor: isDark
                  ? KeyPillColors.bgDark
                  : KeyPillColors.bgLight,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Cambiar el acorde ${convertChord(selChord.name, notation)}`}
          >
            <Text
              style={[styles.barChordText, { color: theme.link }]}
              numberOfLines={1}
            >
              {convertChord(selChord.name, notation)}
            </Text>
            <MaterialIcons name="unfold-more" size={18} color={theme.link} />
          </PressableFeedback>
          <PressableFeedback
            {...left}
            style={styles.barBtn}
            accessibilityRole="button"
            accessibilityLabel="Mover una letra a la izquierda"
          >
            <MaterialIcons name="chevron-left" size={28} color={theme.text} />
          </PressableFeedback>
          <PressableFeedback
            {...right}
            style={styles.barBtn}
            accessibilityRole="button"
            accessibilityLabel="Mover una letra a la derecha"
          >
            <MaterialIcons name="chevron-right" size={28} color={theme.text} />
          </PressableFeedback>
          <View style={styles.flex} />
          <PressableFeedback
            onPress={removeSelected}
            style={styles.barBtn}
            accessibilityRole="button"
            accessibilityLabel="Quitar el acorde"
          >
            <MaterialIcons
              name="delete-outline"
              size={24}
              color={roles.danger}
            />
          </PressableFeedback>
        </View>
      )}
    </>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: theme.background }]}
      // La pantalla empieza bajo la cabecera: sin restarla, el teclado tapaba
      // lo último (el cursor de la línea que escribes).
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
      keyboardVerticalOffset={headerHeight}
    >
      {wide ? (
        <View style={styles.split}>
          <View style={styles.flex}>{editor}</View>
          <View
            style={[styles.side, { borderLeftColor: theme.separator }]}
            accessibilityLabel="Vista previa"
          >
            {sheet}
          </View>
        </View>
      ) : (
        editor
      )}

      <AbcComposerSheet
        visible={composer}
        onClose={() => setComposer(false)}
        songKey={draft.key}
        capo={Number(draft.capo) || 0}
        content={body}
        onDone={(r) => {
          setBody((b) => placeAbcBlock(b, r.label, r.abc, r.place, r.line));
          setComposer(false);
        }}
      />
      <ChordPickerSheet
        visible={picker !== null}
        onClose={() => setPicker(null)}
        used={used}
        notation={notation}
        current={picker?.mode === 'rename' ? selChord?.name : undefined}
        onPick={(chord) => {
          if (!picker || !chord) return;
          if (picker.mode === 'add') {
            const p = picker;
            // El nuevo queda elegido: la barra sale para afinarlo.
            editChord(p.line, (l) => {
              const next = addChord(l, p.pos, chord);
              return { line: next, order: next.chords.length - 1 };
            });
            h.add();
          } else {
            const r = picker.ref;
            editChord(r.line, (l) => ({
              line: renameChord(l, r.index, chord),
              order: r.index,
            }));
          }
          setPicker(null);
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  split: { flex: 1, flexDirection: 'row' },
  side: { flex: 1, borderLeftWidth: StyleSheet.hairlineWidth },
  /** Los atajos de Texto, fijos arriba: tapan la letra que pasa por debajo. */
  sticky: { marginHorizontal: -spacing.md, paddingBottom: spacing.xs },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  headerBtn: { padding: spacing.xs },
  headerSave: { ...typography.title, fontWeight: '700' },
  disabled: { opacity: 0.35 },
  tabs: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  content: { padding: spacing.md, gap: spacing.md },
  hint: { ...typography.caption },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  barChord: {
    minWidth: 56,
    maxWidth: 160,
    height: 44,
    paddingHorizontal: spacing.md - spacing.xs,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  barChordText: { ...typography.title, fontWeight: '700', flexShrink: 1 },
  barBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

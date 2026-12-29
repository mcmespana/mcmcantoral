import SungDots from '@/components/playlist/SungDots';
import { useChoirHistory } from '@/hooks/useChoirHistory';
import React, {
  useCallback,
  useRef,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  TouchableOpacity,
  Pressable,
  Text,
  View,
  StyleSheet,
  Animated,
  Platform,
  useWindowDimensions,
} from 'react-native';
import Swipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import type { SharedValue } from 'react-native-reanimated';
import { openedActionsSide } from '@/utils/swipeSide';
import SwipeActionContent from './ui/SwipeActionContent';
import { PressableFeedback } from 'heroui-native';
import { h } from '@/utils/haptics';
import { IconSymbol } from './ui/IconSymbol';
import { useColorScheme } from '@/hooks/useColorScheme';
import useLargeText from '@/hooks/useLargeText';
import { useContextMenu } from '@/hooks/useContextMenu';
import { listVocab } from '@/utils/vocab';
import { useSettings } from '../contexts/SettingsContext';
import { keyLabel, transposeLabel } from '../utils/transposeKey';
import { MaterialIcons } from '@/components/ui/icons';
import brand, {
  Colors,
  HighlightColors,
  KeyPillColors,
  StateColors,
  SelectedTick,
  SwipeColors,
  SystemGray,
  themeColors,
} from '@/constants/colors';
import { durations } from '@/constants/animations';
import { extractSongMedia, mediaKinds } from '@/types/songMedia';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import type { ResolvedTag } from '@/utils/songTags';

// Type for song data
interface Song {
  title: string;
  filename: string;
  author?: string;
  key?: string;
  capo?: number;
  info?: string;
  album?: string;
  liturgicalTime?: string;
  source?: string;
  rhythm?: string;
  videoEmbed?: string;
  youtubeLinks?: { label: string; url: string }[];
  audioLinks?: { label: string; url: string }[];
  originalCategoryKey?: string;
  numericFilenamePart?: string;
}

interface SongListItemProps {
  song: Song;
  onPress: (song: Song) => void;
  onLongPress?: (song: Song) => void;
  isSearchAllMode?: boolean;
  isSelected: boolean;
  selectedTranspose: number;
  onAddSong: (filename: string) => void;
  onRemoveSong: (filename: string) => void;
  /** Última fila de un grupo con esquinas: el separador sobra. */
  hideSeparator?: boolean;
  /** Etiquetas destacadas que lleva la canción: se ven discretas. */
  featuredTags?: ResolvedTag[];
  /**
   * Insignia discreta fuera de contexto: la subcategoría en la búsqueda
   * general, o «También en» si la canción viene prestada de otra categoría.
   */
  badge?: string;
  /** Línea de la letra donde está lo buscado. */
  lyric?: string;
  /**
   * Pista de gesto (`useGestureHint`): al montarse, la fila se entreabre sola
   * un momento y enseña «Añadir», y vuelve. Solo en UNA fila de la lista.
   */
  hintSwipe?: boolean;
  /** La demostración ha arrancado en esta fila (para contarla). */
  onHintShown?: (filename: string) => void;
  /** El usuario ha añadido deslizando: ya conoce el gesto. */
  onSwipeAdd?: () => void;
  /**
   * «playlist» / «repertorio» (`useListVocab().one`). Lo pasa la lista: un
   * hook por fila suscribiría cientos de veces la configuración.
   */
  listWord?: string;
}

/** Espera antes de la demostración: que la lista se haya posado. */
const HINT_DELAY_MS = 900;
/** Cuánto se queda abierta la fila en la demostración. */
const HINT_HOLD_MS = 1100;
/**
 * Arrastre (px) a partir del cual soltar ya ejecuta la acción: la mitad de
 * los 100 px de la acción, el umbral por defecto de `ReanimatedSwipeable`.
 */
const ARM_AT = 50;
/**
 * Ancho de la columna del número (a letra normal): «186» en una categoría,
 * «I186» en «Buscar», donde lleva la letra de la categoría. Fijo y a la
 * derecha, para que los títulos empiecen todos en la misma vertical.
 */
const NUMBER_COL = 28;
const CODE_COL = 40;
/** El puntito verde de «en tu playlist». */
const SELECTED_DOT = 6;

const SongListItem: React.FC<SongListItemProps> = React.memo(
  function SongListItem({
    song,
    onPress,
    onLongPress,
    isSearchAllMode = false,
    isSelected,
    selectedTranspose,
    onAddSong,
    onRemoveSong,
    hideSeparator = false,
    featuredTags,
    badge,
    lyric,
    hintSwipe = false,
    onHintShown,
    onSwipeAdd,
    listWord = listVocab().one,
  }) {
    const { settings } = useSettings();
    const { notation } = settings;
    const scheme = useColorScheme();
    const sung = useChoirHistory();
    const isDark = scheme === 'dark';
    // Letra del sistema grande: el título cabía en ~10 caracteres a una
    // línea; pasa a poder ocupar varias.
    const large = useLargeText();
    const { fontScale } = useWindowDimensions();
    // Estilos de módulo, uno por tema: antes cada fila hacía su propio
    // `StyleSheet.create` de ~45 estilos al montarse.
    const styles = isDark ? stylesDark : stylesLight;
    const swipeableRow = useRef<SwipeableMethods>(null);
    // Mientras dura la demostración, abrir la fila NO añade la canción, ni
    // suena la háptica de «armado»: no la ha causado el usuario.
    const hintingRef = useRef(false);
    const onArm = useCallback(() => {
      if (!hintingRef.current) h.select();
    }, []);

    // Pista de gesto: la fila se entreabre sola (las acciones reales, con su
    // «Añadir» verde) y se vuelve a cerrar. Si el usuario toca mientras, el
    // gesto de la fila manda sobre la demostración. Arranca UNA vez por fila
    // y no se corta aunque la prop cambie después; solo al desmontar.
    const hintTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
    const hintStarted = useRef(false);
    useEffect(() => {
      if (!hintSwipe || hintStarted.current || isSelected || isWeb) return;
      hintStarted.current = true;
      const timers = hintTimers.current;
      timers.push(
        setTimeout(() => {
          hintingRef.current = true;
          onHintShown?.(song.filename);
          swipeableRow.current?.openRight();
          timers.push(
            setTimeout(() => {
              swipeableRow.current?.close();
              // Margen para que el cierre acabe antes de volver a armar.
              timers.push(
                setTimeout(() => {
                  hintingRef.current = false;
                }, HINT_DELAY_MS),
              );
            }, HINT_HOLD_MS),
          );
        }, HINT_DELAY_MS),
      );
      // Solo al recibir la pista: la selección no la relanza.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [hintSwipe]);
    useEffect(() => {
      const timers = hintTimers.current;
      return () => timers.forEach(clearTimeout);
    }, []);
    const backgroundColorAnim = useRef(
      new Animated.Value(isSelected ? 1 : 0),
    ).current;

    // El valor ya NACE en su destino (`isSelected ? 1 : 0`), así que en el
    // montaje no hay nada que animar. Antes se lanzaba igualmente un
    // `Animated.timing` de 0 a 0 sin driver nativo (250 ms de rAF en el hilo
    // de JS) por cada fila que entraba al hacer scroll, compitiendo con el
    // propio scroll. Solo se anima cuando la selección CAMBIA.
    const prevSelected = useRef(isSelected);
    useEffect(() => {
      if (prevSelected.current === isSelected) return;
      prevSelected.current = isSelected;
      Animated.timing(backgroundColorAnim, {
        toValue: isSelected ? 1 : 0,
        duration: durations.base,
        useNativeDriver: false,
      }).start();
    }, [isSelected, backgroundColorAnim]);

    const animatedStyle = useMemo(
      () => ({
        backgroundColor: backgroundColorAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [
            isDark ? Colors.dark.background : Colors.light.background,
            isDark ? StateColors.selectedBgDark : StateColors.selectedBgLight,
          ],
        }),
      }),
      [backgroundColorAnim, isDark],
    );

    // Web: la fila reacciona al cursor y lleva un botón visible para añadir o
    // quitar de «Tu selección». Con ratón, arrastrar la fila (el swipe) o
    // descubrir el clic derecho no es una forma razonable de armar la lista.
    const [hovered, setHovered] = useState(false);
    const hoverProps = isWeb
      ? {
          onPointerEnter: () => setHovered(true),
          onPointerLeave: () => setHovered(false),
        }
      : null;

    const renderRightActions = (
      _progress: SharedValue<number>,
      translation: SharedValue<number>,
    ) => (
      <TouchableOpacity
        style={styles.rightAction}
        onPress={() => {
          h.add();
          onAddSong(song.filename);
          swipeableRow.current?.close();
        }}
      >
        <SwipeActionContent
          translation={translation}
          inputRange={[-100, 0]}
          outputRange={[0, 100]}
          property="translateX"
          style={styles.actionContent}
          armAt={ARM_AT}
          onArm={onArm}
        >
          <IconSymbol name="plus.circle" size={22} color={brand.white} />
          <Text style={styles.actionText}>Añadir</Text>
        </SwipeActionContent>
      </TouchableOpacity>
    );

    const renderLeftActions = (
      _progress: SharedValue<number>,
      translation: SharedValue<number>,
    ) => (
      <TouchableOpacity
        style={styles.leftAction}
        onPress={() => {
          h.remove();
          onRemoveSong(song.filename);
          swipeableRow.current?.close();
        }}
      >
        <SwipeActionContent
          translation={translation}
          inputRange={[0, 100]}
          outputRange={[-100, 0]}
          property="translateX"
          style={styles.actionContent}
          armAt={ARM_AT}
          onArm={onArm}
        >
          <IconSymbol name="minus.circle" size={22} color={brand.white} />
          <Text style={styles.actionText}>Quitar</Text>
        </SwipeActionContent>
      </TouchableOpacity>
    );

    const cleanTitle = song.title.replace(/^\d+\.\s*/, '');
    // Lo que va en la columna del número. Sin ceros a la izquierda («2», no
    // «02»).
    const number = song.numericFilenamePart
      ? String(
          parseInt(song.numericFilenamePart, 10) || song.numericFilenamePart,
        )
      : '';
    const leadCode =
      isSearchAllMode && number
        ? `${song.originalCategoryKey ?? ''}${number}`
        : number;
    const shownKey = keyLabel(song.key, selectedTranspose, notation);
    const toggleLabel = isSelected
      ? `Quitar de tu ${listWord}`
      : `Añadir a tu ${listWord}`;

    // Indicador sutil de multimedia (▶ vídeo / 🎧 audio / 🔗 enlaces) en la fila.
    const kinds = useMemo(() => mediaKinds(extractSongMedia(song)), [song]);
    const hasMedia = kinds.video || kinds.audio || kinds.links;
    // El mismo rol que la leyenda «vídeo · audio» de la cabecera de la lista:
    // antes era un gris a mano que en claro se quedaba en 2:1 sobre blanco.
    const mediaIconColor = themeColors(isDark).textMuted;

    const contextHandler = useCallback(() => {
      h.tap();
      onLongPress?.(song);
    }, [onLongPress, song]);
    const contextMenuProps = useContextMenu(
      onLongPress ? contextHandler : undefined,
    );

    return (
      <Swipeable
        ref={swipeableRow}
        renderRightActions={!isSelected ? renderRightActions : undefined}
        renderLeftActions={isSelected ? renderLeftActions : undefined}
        onSwipeableOpen={(direction) => {
          // El lado ABIERTO, no la dirección del dedo (ver `utils/swipeSide`).
          const side = openedActionsSide(direction);
          // La demostración abre la fila de verdad: eso no es añadir.
          if (hintingRef.current) return;
          if (side === 'right' && !isSelected) {
            h.add();
            onAddSong(song.filename);
            onSwipeAdd?.();
            swipeableRow.current?.close();
          } else if (side === 'left' && isSelected) {
            h.remove();
            onRemoveSong(song.filename);
            swipeableRow.current?.close();
          }
        }}
      >
        <Animated.View
          style={[styles.songItemOuter, animatedStyle]}
          {...hoverProps}
        >
          {/* Fuera del flujo, en el margen: si empujara el número, los
              títulos de las filas seleccionadas no empezarían donde los
              demás. */}
          {isSelected && <View style={styles.selectedDot} />}
          <Pressable
            onPress={() => onPress(song)}
            style={({ pressed }) => [
              styles.songItemInner,
              hideSeparator && styles.noSeparator,
              (hovered || pressed) && styles.hovered,
              pressed && styles.pressed,
            ]}
            // En la web, `button` pinta un <button> y el «+» de dentro es
            // otro: un botón dentro de otro no es HTML válido.
            accessibilityRole={isWeb ? 'link' : 'button'}
            accessibilityLabel={[
              leadCode,
              cleanTitle,
              song.author,
              lyric,
              shownKey ? `tono ${shownKey}` : undefined,
            ]
              .filter(Boolean)
              .join(', ')}
            accessibilityState={{ selected: isSelected }}
            accessibilityActions={[{ name: 'toggle', label: toggleLabel }]}
            onAccessibilityAction={(e) => {
              if (e.nativeEvent.actionName !== 'toggle') return;
              if (isSelected) onRemoveSong(song.filename);
              else onAddSong(song.filename);
            }}
            {...contextMenuProps}
          >
            <View style={styles.leftSection}>
              {/* El número va delante, en su columna fija y a la derecha: en
                  misa se busca «la 98». En «Buscar» lleva además la letra de
                  la categoría («I86»), en el mismo sitio. */}
              {!!leadCode && (
                <Text
                  style={[
                    styles.numberColumn,
                    {
                      width:
                        (isSearchAllMode ? CODE_COL : NUMBER_COL) *
                        Math.max(fontScale, 1),
                    },
                  ]}
                  numberOfLines={1}
                >
                  {leadCode}
                </Text>
              )}
              <View style={styles.songInfoContainer}>
                {/* El título es lo que identifica la canción: dos líneas
                    antes que «Vive y comunica el Caris…». */}
                <Text style={styles.songTitle} numberOfLines={large ? 4 : 2}>
                  {cleanTitle}
                </Text>
                {(!!song.author ||
                  hasMedia ||
                  !!badge ||
                  (featuredTags && featuredTags.length > 0)) && (
                  <View style={styles.metaLine}>
                    {!!song.author && (
                      <Text
                        style={styles.authorText}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {song.author}
                      </Text>
                    )}
                    {/* Vídeo, audio y enlaces van con el autor (lo
                        secundario, junto): a la derecha le quitaban sitio al
                        título, que se partía en «70 Veces / 7». */}
                    {hasMedia && (
                      <View style={styles.mediaIndicators}>
                        {kinds.video && (
                          <MaterialIcons
                            name="play-arrow"
                            size={13}
                            color={mediaIconColor}
                          />
                        )}
                        {kinds.audio && (
                          <MaterialIcons
                            name="headphones"
                            size={12}
                            color={mediaIconColor}
                          />
                        )}
                        {kinds.links && (
                          <MaterialIcons
                            name="link"
                            size={12}
                            color={mediaIconColor}
                          />
                        )}
                      </View>
                    )}
                    {!!badge && (
                      <View style={styles.tagPill} accessibilityLabel={badge}>
                        <Text style={styles.tagPillText} numberOfLines={1}>
                          {badge}
                        </Text>
                      </View>
                    )}
                    {featuredTags && featuredTags.length > 0 && (
                      // Una pastilla callada, como las del tono: en texto
                      // suelto detrás del autor parecía un segundo autor.
                      <View
                        style={styles.tagPill}
                        accessibilityLabel={`Etiquetas: ${featuredTags
                          .map((t) => t.label)
                          .join(', ')}`}
                      >
                        {featuredTags[0].emoji ? (
                          <Text style={styles.tagPillText}>
                            {featuredTags[0].emoji}
                          </Text>
                        ) : (
                          <MaterialIcons
                            name="local-offer"
                            size={10}
                            color={themeColors(isDark).textMuted}
                          />
                        )}
                        <Text style={styles.tagPillText} numberOfLines={1}>
                          {featuredTags[0].label}
                          {featuredTags.length > 1
                            ? ` +${featuredTags.length - 1}`
                            : ''}
                        </Text>
                      </View>
                    )}
                  </View>
                )}
                {!!lyric && (
                  <Text style={styles.lyricText} numberOfLines={large ? 3 : 2}>
                    {lyric}
                  </Text>
                )}
                {sung.enabled ? (
                  <SungDots history={sung.history?.get(song.filename)} />
                ) : null}
              </View>
            </View>
            <View style={styles.rightSection}>
              {song.capo && song.capo > 0 ? (
                <View style={styles.capoPill}>
                  <Text style={styles.capoText}>{`C${song.capo}`}</Text>
                </View>
              ) : null}
              {shownKey ? (
                selectedTranspose !== 0 ? (
                  // Sin tachados en las listas (design.md §4): el tono de tu
                  // playlist, con borde, y los semitonos detrás.
                  <View style={styles.toneTransposedWrap}>
                    <View style={styles.keyPillTransposed}>
                      <Text style={styles.keyTextTransposed}>{shownKey}</Text>
                    </View>
                    <Text style={styles.transposeParenLabel}>
                      {transposeLabel(selectedTranspose)}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.keyPill}>
                    <Text style={styles.keyText}>{shownKey}</Text>
                  </View>
                )
              ) : null}
              {isWeb && (
                <PressableFeedback
                  onPress={() =>
                    isSelected
                      ? onRemoveSong(song.filename)
                      : onAddSong(song.filename)
                  }
                  style={styles.webSelectButton}
                  accessibilityRole="button"
                  accessibilityLabel={`${toggleLabel}: «${cleanTitle}»`}
                >
                  {/* Contorno neutro: el ámbar de relleno es de la acción
                      principal de la pantalla, no de cada fila. */}
                  <MaterialIcons
                    name={isSelected ? 'check-circle' : 'add-circle-outline'}
                    size={22}
                    color={
                      isSelected
                        ? SelectedTick[isDark ? 'dark' : 'light']
                        : themeColors(isDark).icon
                    }
                  />
                </PressableFeedback>
              )}
            </View>
          </Pressable>
        </Animated.View>
      </Swipeable>
    );
  },
);

const isWeb = Platform.OS === 'web';

const createStyles = (scheme: 'light' | 'dark' | null) => {
  const isDark = scheme === 'dark';
  return StyleSheet.create({
    songItemOuter: {},
    songItemInner: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: themeColors(isDark).separator,
    },
    noSeparator: {
      borderBottomWidth: 0,
    },
    hovered: {
      backgroundColor: isDark
        ? StateColors.hoverOverlayDark
        : StateColors.hoverOverlay,
    },
    // Al pulsar, la fila se ilumina al instante (como las listas del
    // sistema): sin animación, que esto se toca decenas de veces.
    pressed: {
      backgroundColor: isDark
        ? StateColors.pressedOverlayDark
        : StateColors.pressedOverlay,
    },
    // 44 pt de área táctil; el margen negativo lo come el padding de la fila
    // para que la altura no crezca.
    webSelectButton: {
      width: 44,
      height: 44,
      marginVertical: -spacing.sm,
      marginRight: -spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radii.pillFull,
    },
    leftSection: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      marginRight: 12,
    },
    // En el margen izquierdo de la fila, centrado en sus 16 pt.
    selectedDot: {
      position: 'absolute',
      left: (spacing.md - SELECTED_DOT) / 2,
      top: '50%',
      marginTop: -SELECTED_DOT / 2,
      width: SELECTED_DOT,
      height: SELECTED_DOT,
      borderRadius: radii.pillFull,
      backgroundColor: SwipeColors.add,
      zIndex: 1,
    },
    songInfoContainer: {
      flex: 1,
    },
    songTitle: {
      ...typography.body,
      lineHeight: 21,
      color: themeColors(isDark).text,
      fontWeight: '500',
      letterSpacing: -0.2,
    },
    metaLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    // Ancho fijo (lo pone la fila según la escala de letra), a la derecha.
    numberColumn: {
      ...typography.subhead,
      fontWeight: '600',
      color: themeColors(isDark).textSecondary,
      fontVariant: ['tabular-nums'],
      textAlign: 'right',
      marginRight: spacing.sm + spacing.xs,
    },
    // Discretas: que se vean sin competir con el título ni el autor.
    tagPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      flexShrink: 1,
      maxWidth: '55%',
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: radii.pillFull,
      backgroundColor: themeColors(isDark).backgroundSunken,
    },
    tagPillText: {
      ...typography.micro,
      fontWeight: '600',
      color: themeColors(isDark).textSecondary,
      flexShrink: 1,
    },
    authorText: {
      ...typography.caption,
      // Era #8E8E93 en claro: 3,3:1 sobre blanco, por debajo del mínimo.
      color: themeColors(isDark).textSecondary,
      fontStyle: 'italic',
      flexShrink: 1,
    },
    lyricText: {
      ...typography.footnote,
      color: themeColors(isDark).textSecondary,
      marginTop: spacing.xs,
    },
    rightSection: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    mediaIndicators: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      flexShrink: 0,
    },
    capoPill: {
      paddingHorizontal: 6,
      paddingVertical: 3,
      borderRadius: radii.xs,
      backgroundColor: isDark ? Colors.dark.card : SystemGray.light.gray5,
    },
    capoText: {
      ...typography.micro,
      fontWeight: '600',
      color: themeColors(isDark).textSecondary,
      fontVariant: ['tabular-nums'],
    },
    keyPill: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radii.xs,
      backgroundColor: isDark ? KeyPillColors.bgDark : KeyPillColors.bgLight,
    },
    keyText: {
      ...typography.caption,
      fontWeight: '700',
      color: themeColors(isDark).link,
    },
    toneTransposedWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    keyPillTransposed: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: radii.xs,
      backgroundColor: isDark
        ? HighlightColors.dark.bg
        : HighlightColors.light.bg,
      borderWidth: 1,
      borderColor: isDark
        ? HighlightColors.dark.border
        : HighlightColors.light.border,
    },
    keyTextTransposed: {
      ...typography.caption,
      fontWeight: '700',
      // Antes era el fg de CLARO también en oscuro: #7A5A00 sobre #3A2D0A,
      // ilegible. Mismo fallo que el azul de marca en oscuro (§H4).
      color: isDark ? HighlightColors.dark.fg : HighlightColors.light.fg,
    },
    transposeParenLabel: {
      ...typography.micro,
      fontWeight: '700',
      color: themeColors(isDark).textMuted,
      fontVariant: ['tabular-nums'],
    },
    rightAction: {
      backgroundColor: SwipeColors.add,
      justifyContent: 'center',
      alignItems: 'center',
      width: 100,
    },
    leftAction: {
      backgroundColor: SwipeColors.remove,
      justifyContent: 'center',
      alignItems: 'center',
      width: 100,
    },
    actionContent: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionText: {
      color: brand.white,
      ...typography.footnote,
      fontWeight: '600',
      marginTop: 4,
    },
  });
};

const stylesLight = createStyles('light');
const stylesDark = createStyles('dark');

export default SongListItem;

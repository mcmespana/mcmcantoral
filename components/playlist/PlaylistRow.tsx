/**
 * Fila de canción dentro de la pantalla de la playlist («Editar playlist»).
 *
 * Diferencias con `SongListItem`:
 *   - Muestra el tono TRANSPORTADO de la playlist (con borde y los semitonos
 *     detrás; sin tachados en las listas, `design.md` §4).
 *   - Tiene controles opcionales de reorden (↑ / ↓) en «En orden».
 *   - Numerador opcional (posición 1, 2, 3...).
 *   - Indicador opcional de «sonando ahora» (modo coro).
 */
import SungDots from '@/components/playlist/SungDots';
import { useChoirHistory } from '@/hooks/useChoirHistory';
import React, { useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
  useWindowDimensions,
} from 'react-native';
import Swipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, {
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import { openedActionsSide } from '@/utils/swipeSide';
import SwipeActionContent from '@/components/ui/SwipeActionContent';
import { MaterialIcons } from '@/components/ui/icons';
import { h } from '@/utils/haptics';
import { IconSymbol } from '@/components/ui/IconSymbol';
import { useColorScheme } from '@/hooks/useColorScheme';
import useLargeText from '@/hooks/useLargeText';
import { useSettings } from '@/contexts/SettingsContext';
import { useContextMenu } from '@/hooks/useContextMenu';
import { keyLabel, transposeLabel } from '@/utils/transposeKey';
import brand, {
  HighlightColors,
  KeyPillColors,
  StateColors,
  SwipeColors,
} from '@/constants/colors';
import { Palette, TouchTarget } from '@/constants/theme';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii } from '@/constants/uiStyles';

interface Song {
  title: string;
  filename: string;
  author?: string;
  key?: string;
  capo?: number;
}

interface Props {
  song: Song;
  transpose: number;
  /** Override de cejilla para esta sesión. null = usar la original. */
  capoOverride?: number | null;
  /** Si se indica, se muestra delante (1, 2, 3…). */
  position?: number;
  /** Solo en «En orden». */
  showReorderControls?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onPress: () => void;
  onRemove: () => void;
  /**
   * Long-press sobre la fila («En orden» en nativo: inicia el arrastre de la
   * lista reordenable).
   */
  onLongPress?: () => void;
  /**
   * Abre un menú contextual (subir / bajar / quitar). Solo se cablea en web
   * (clic derecho); en nativo el long-press ya está ocupado por el arrastre.
   */
  onContextMenu?: () => void;
  /** Marca esta canción como la actual en una sesión de coro. */
  isNowPlaying?: boolean;
}

/** Ancho de la columna del número (a letra normal), como en el cantoral. */
const NUMBER_COL = 24;
/** Ancho de la acción de deslizar: «Quitar». */
const ACTION_W = 100;

/**
 * El rojo de «Quitar» solo existe mientras se desliza. Pintado siempre debajo
 * de la fila, asomaba por las esquinas redondeadas de las tarjetas de «Por
 * categoría» (una línea rosada en el borde, en claro).
 */
function RemoveAction({
  translation,
  onPress,
  styles,
}: {
  translation: SharedValue<number>;
  onPress: () => void;
  styles: RowStyles;
}) {
  const shown = useAnimatedStyle(() => ({
    opacity: translation.get() > 0.5 ? 1 : 0,
  }));
  return (
    <Animated.View style={[styles.leftAction, shown]}>
      <Pressable style={styles.leftActionPress} onPress={onPress}>
        <SwipeActionContent
          translation={translation}
          inputRange={[0, ACTION_W]}
          outputRange={[-ACTION_W, 0]}
          property="translateX"
          style={styles.actionContent}
          // Mitad de la acción (umbral por defecto del swipe): pasado ahí,
          // soltar ya quita. Salto + tic para que se sepa.
          armAt={ACTION_W / 2}
          onArm={h.select}
        >
          <IconSymbol name="minus.circle" size={22} color={brand.white} />
          <Text style={styles.actionText}>Quitar</Text>
        </SwipeActionContent>
      </Pressable>
    </Animated.View>
  );
}

const PlaylistRow: React.FC<Props> = ({
  song,
  transpose,
  capoOverride,
  position,
  showReorderControls,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  onPress,
  onRemove,
  onLongPress,
  onContextMenu,
  isNowPlaying,
}) => {
  const isDark = useColorScheme() === 'dark';
  const styles = isDark ? stylesDark : stylesLight;
  const t = isDark ? Palette.dark : Palette.light;
  const { settings } = useSettings();
  const { notation } = settings;
  const swipeableRef = useRef<SwipeableMethods>(null);
  const sung = useChoirHistory();
  // Letra del sistema grande: el título puede ocupar más líneas.
  const large = useLargeText();
  const { fontScale } = useWindowDimensions();

  // Menú contextual: en nativo el long-press inicia el arrastre, así que solo
  // activamos el clic derecho en web (donde no hay drag & drop).
  const contextMenu = useContextMenu(onContextMenu);
  const webContextMenuProps = Platform.OS === 'web' ? contextMenu : {};

  const cleanTitle = song.title.replace(/^\d+\.\s*/, '');
  // El tono de la playlist, con mayúsculas solo en la nota («Dbm», no «DBM»).
  const shownKey = keyLabel(song.key, transpose, notation);
  const capoOverridden = capoOverride !== null && capoOverride !== undefined;
  const displayCapo = capoOverridden ? capoOverride : song.capo;
  const showCapo = !!displayCapo && displayCapo > 0;

  const remove = () => {
    h.remove();
    swipeableRef.current?.close();
    onRemove();
  };
  const moveUp = () => {
    h.select();
    onMoveUp?.();
  };
  const moveDown = () => {
    h.select();
    onMoveDown?.();
  };

  const a11yLabel = [
    position !== undefined ? `${position}.` : null,
    cleanTitle,
    song.author,
    shownKey
      ? `tono ${shownKey}${transpose ? ` (${transposeLabel(transpose)})` : ''}`
      : null,
    showCapo ? `cejilla ${displayCapo}` : null,
    isNowPlaying ? 'sonando ahora' : null,
  ]
    .filter(Boolean)
    .join(', ');
  // Lo que se hace deslizando o arrastrando, también con el lector de
  // pantalla.
  const a11yActions = [
    { name: 'remove', label: 'Quitar' },
    ...(showReorderControls && canMoveUp
      ? [{ name: 'moveUp', label: 'Subir' }]
      : []),
    ...(showReorderControls && canMoveDown
      ? [{ name: 'moveDown', label: 'Bajar' }]
      : []),
  ];

  return (
    <Swipeable
      ref={swipeableRef}
      renderLeftActions={(_progress, translation) => (
        <RemoveAction
          translation={translation}
          onPress={remove}
          styles={styles}
        />
      )}
      onSwipeableOpen={(direction) => {
        // El lado ABIERTO, no la dirección del dedo (ver `utils/swipeSide`):
        // «Quitar» está a la izquierda.
        if (openedActionsSide(direction) === 'left') remove();
      }}
    >
      <View style={[styles.outer, isNowPlaying && styles.outerNowPlaying]}>
        <Pressable
          onPress={onPress}
          onLongPress={
            onLongPress
              ? () => {
                  h.select();
                  onLongPress();
                }
              : undefined
          }
          delayLongPress={250}
          // Al pulsar, la fila se ilumina al instante (como las listas del
          // sistema): sin animación, que esto se toca decenas de veces.
          style={({ pressed }) => [styles.inner, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
          accessibilityActions={a11yActions}
          onAccessibilityAction={(e) => {
            const name = e.nativeEvent.actionName;
            if (name === 'remove') onRemove();
            else if (name === 'moveUp') onMoveUp?.();
            else if (name === 'moveDown') onMoveDown?.();
          }}
          {...webContextMenuProps}
        >
          {position !== undefined ? (
            <Text
              style={[
                styles.numberColumn,
                { width: NUMBER_COL * Math.max(fontScale, 1) },
                isNowPlaying && styles.numberNowPlaying,
              ]}
              numberOfLines={1}
            >
              {position}
            </Text>
          ) : isNowPlaying ? (
            <MaterialIcons
              name="graphic-eq"
              size={18}
              color={t.accentText}
              style={styles.nowPlayingIcon}
            />
          ) : null}

          <View style={styles.songInfoContainer}>
            {/* El título es lo que identifica la canción: dos líneas antes
                que «La Fuerza de un S…». */}
            <Text style={styles.songTitle} numberOfLines={large ? 4 : 2}>
              {cleanTitle}
            </Text>
            {song.author ? (
              <Text style={styles.authorText} numberOfLines={1}>
                {song.author}
              </Text>
            ) : null}
            {sung.enabled ? (
              <SungDots history={sung.history?.get(song.filename)} />
            ) : null}
          </View>

          <View style={styles.rightSection}>
            {showCapo ? (
              <View
                style={[
                  styles.capoPill,
                  capoOverridden && styles.pillOverridden,
                ]}
              >
                <Text
                  style={[
                    styles.capoText,
                    capoOverridden && styles.textOverridden,
                  ]}
                >
                  {`C${displayCapo}`}
                </Text>
              </View>
            ) : null}
            {shownKey ? (
              transpose !== 0 ? (
                // El tono de tu playlist, con borde, y los semitonos detrás.
                <View style={styles.toneTransposedWrap}>
                  <View style={[styles.keyPill, styles.pillOverridden]}>
                    <Text style={[styles.keyText, styles.textOverridden]}>
                      {shownKey}
                    </Text>
                  </View>
                  <Text style={styles.transposeLabel}>
                    {transposeLabel(transpose)}
                  </Text>
                </View>
              ) : (
                <View style={styles.keyPill}>
                  <Text style={styles.keyText}>{shownKey}</Text>
                </View>
              )
            ) : null}
          </View>
        </Pressable>

        {showReorderControls ? (
          <View style={styles.reorderCol}>
            <Pressable
              style={({ pressed }) => [
                styles.reorderBtn,
                pressed && styles.pressed,
              ]}
              onPress={moveUp}
              disabled={!canMoveUp}
              accessibilityRole="button"
              accessibilityLabel={`Subir «${cleanTitle}»`}
              accessibilityState={{ disabled: !canMoveUp }}
            >
              <MaterialIcons
                name="keyboard-arrow-up"
                size={24}
                color={t.icon}
                style={!canMoveUp && styles.reorderIconDisabled}
              />
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.reorderBtn,
                pressed && styles.pressed,
              ]}
              onPress={moveDown}
              disabled={!canMoveDown}
              accessibilityRole="button"
              accessibilityLabel={`Bajar «${cleanTitle}»`}
              accessibilityState={{ disabled: !canMoveDown }}
            >
              <MaterialIcons
                name="keyboard-arrow-down"
                size={24}
                color={t.icon}
                style={!canMoveDown && styles.reorderIconDisabled}
              />
            </Pressable>
          </View>
        ) : null}
      </View>
    </Swipeable>
  );
};

const createStyles = (isDark: boolean) => {
  const t = isDark ? Palette.dark : Palette.light;
  const hl = isDark ? HighlightColors.dark : HighlightColors.light;
  return StyleSheet.create({
    outer: {
      backgroundColor: t.background,
      flexDirection: 'row',
      alignItems: 'stretch',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: t.separator,
    },
    // Sonando ahora en el coro: el ámbar suave de «lo que está vivo», opaco
    // para que no se vea el rojo de «Quitar» a través.
    outerNowPlaying: { backgroundColor: t.accentSoftSolid },
    inner: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm + spacing.xs,
      minHeight: TouchTarget.min + spacing.md,
      paddingVertical: spacing.sm + spacing.xs,
      paddingHorizontal: spacing.md,
    },
    pressed: {
      backgroundColor: isDark
        ? StateColors.pressedOverlayDark
        : StateColors.pressedOverlay,
    },
    // Fijo y a la derecha: los títulos empiezan todos en la misma vertical.
    numberColumn: {
      ...typography.subhead,
      fontWeight: '600',
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
      textAlign: 'right',
    },
    numberNowPlaying: { color: t.accentText },
    nowPlayingIcon: { marginLeft: -spacing.xs },
    songInfoContainer: { flex: 1, minWidth: 0 },
    songTitle: {
      ...typography.body,
      lineHeight: 21,
      color: t.text,
      fontWeight: '500',
      letterSpacing: -0.2,
    },
    authorText: {
      ...typography.caption,
      color: t.textSecondary,
      fontStyle: 'italic',
      marginTop: 2,
    },
    rightSection: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      flexShrink: 0,
    },
    capoPill: {
      paddingHorizontal: 6,
      paddingVertical: 3,
      borderRadius: radii.xs,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: isDark ? KeyPillColors.bgDark : KeyPillColors.bgLight,
    },
    capoText: {
      ...typography.micro,
      fontWeight: '600',
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    keyPill: {
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: radii.xs,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: isDark ? KeyPillColors.bgDark : KeyPillColors.bgLight,
    },
    keyText: {
      ...typography.caption,
      fontWeight: '700',
      color: t.accentText,
    },
    // Cambiado para esta playlist (tono o cejilla): con borde, como en el
    // cantoral.
    pillOverridden: { backgroundColor: hl.bg, borderColor: hl.border },
    textOverridden: { color: hl.fg },
    toneTransposedWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    transposeLabel: {
      ...typography.micro,
      fontWeight: '700',
      color: t.textMuted,
      fontVariant: ['tabular-nums'],
    },
    // ↑ ↓ de 44 de ancho, cada uno con la mitad del alto de la fila.
    reorderCol: {
      width: TouchTarget.min,
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderLeftColor: t.separator,
    },
    reorderBtn: {
      flex: 1,
      minHeight: TouchTarget.min / 2 + spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    reorderIconDisabled: { opacity: 0.3 },
    leftAction: {
      backgroundColor: SwipeColors.remove,
      width: ACTION_W,
    },
    leftActionPress: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    actionContent: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionText: {
      ...typography.footnote,
      color: brand.white,
      fontWeight: '600',
      marginTop: 4,
    },
  });
};

type RowStyles = ReturnType<typeof createStyles>;
// Estilos de módulo, uno por tema: una fila por canción no debe hacer su
// propio `StyleSheet.create`.
const stylesLight = createStyles(false);
const stylesDark = createStyles(true);

export default PlaylistRow;

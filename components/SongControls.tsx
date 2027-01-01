import BottomBar, {
  BOTTOM_BAR_SPACE,
  type BottomBarItem,
} from '@/components/ui/BottomBar';
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  Pressable,
  BackHandler,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from 'expo-router/react-navigation';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { h } from '@/utils/haptics';
import { PressableFeedback } from 'heroui-native';
import { useToast } from '@/contexts/AppToastContext';
import { MaterialIcons } from '@/components/ui/icons';
import { DEFAULT_FONT_SIZE_EM } from '../contexts/SettingsContext';
import { transposeLabel } from '@/utils/transposeKey';
import { openCantoral } from '@/utils/cantoralNavigation';
import { buildSongPrintHtml, printHtmlInNewWindow } from '@/utils/printSong';
import SongFontBottomSheet, {
  type SheetViewOptions,
} from './SongFontBottomSheet';
import TransposeBottomSheet from './TransposeBottomSheet';
import type { VoicingScopeProps } from '@/components/song-sheet/VoicingScope';
import ReportBugsModal from './ReportBugsModal';
import AdminCodeSheet from '@/components/AdminCodeSheet';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { openSongInWebEditor } from '@/utils/webEditor';
import { logger } from '@/utils/logger';
import { catalogCategory } from '@/services/catalog/titles';
import { useSaveKeyToCantoral } from '@/hooks/useSaveKeyToCantoral';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useTheme } from '@/hooks/useTheme';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useTabBarClearance } from '@/hooks/useTabBarClearance';
import useLargeText from '@/hooks/useLargeText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { durations, motionEasings } from '@/constants/animations';
import SheetScrollView from '@/components/sheet/sheetScroll';

interface FontOption {
  name: string;
  cssValue: string;
}

interface SongControlsProps {
  chordsVisible: boolean;
  /** La canción tiene al menos una directiva {arr:}. */
  hasArrangements?: boolean;
  /** Arreglos visibles (efímero por canción). */
  arrangementsVisible?: boolean;
  onToggleArrangements?: () => void;
  /** Algún estribillo se repite: tiene sentido plegarlos. */
  hasRepeats?: boolean;
  /** Vista compacta (estribillos repetidos plegados). Preferencia global. */
  compactView?: boolean;
  onToggleCompact?: () => void;
  /** Opciones de vista de la hoja (en «Letra y vista»). */
  view?: SheetViewOptions;
  currentTranspose: number;
  currentFontSizeEm: number;
  currentFontFamily: string;
  availableFonts: FontOption[];
  notation: 'EN' | 'ES';
  onToggleChords: () => void;
  onSetTranspose: (semitones: number) => void;
  onSetFontSize: (sizeEm: number) => void;
  onSetFontFamily: (fontFamily: string) => void;
  onToggleNotation: () => void;
  onCopyLyrics: () => void;
  /** Los apuntes de la canción (✎, `05`): capas y lista. */
  onOpenNotes?: () => void;
  /** Cuántos apuntes tiene (para la etiqueta). */
  notesCount?: number;
  songTitle?: string;
  songFilename?: string;
  songAuthor?: string;
  songKey?: string;
  songCapo?: number;
  songInfo?: string;
  songContent?: string;
  firebaseCategory?: string;
  /** Override de cejilla para esta sesión/playlist. undefined = no disponible. */
  currentCapoOverride?: number | null;
  onSetCapoOverride?: (capo: number | null) => void;
  /** «¿Para quién?» en la hoja de tono (`utils/songVoicing.ts`). */
  transposeScope?: VoicingScopeProps;
  /** «Tú» en la hoja de Tono y cejilla (`MyVoicingCard`). */
  transposeMine?: { youSee?: string; hasCapo: boolean };
  /**
   * Avisa cuando se abre o se cierra algo de lo suyo (el menú, una hoja o un
   * modal), para que la pantalla no reaccione a sus propios atajos de teclado
   * mientras tanto.
   */
  onOverlayChange?: (open: boolean) => void;
  /**
   * Botones de la pantalla delante y detrás de los de la canción (en el
   * Atril: «Lista», ⏮ «Siguiente · …» ⏭, «Consola»).
   */
  leadingItems?: BottomBarItem[];
  trailingItems?: BottomBarItem[];
  /** Ancho máximo de la barra (en iPad caben más botones con texto). */
  barMaxWidth?: number;
  /** Sin barra ni menú («Solo la letra»); las hojas siguen montadas. */
  hidden?: boolean;
  /** Distancia del menú «⋯» al borde derecho de su contenedor. */
  menuRight?: number;
  /** Quita los menús de en medio (botón de la barra). */
  onReaderMode?: () => void;
  /** El afinador va en «⋯» y no en la barra (móvil con más botones). */
  tunerInMenu?: boolean;
}

/**
 * La insignia del botón de tono: lo que cambia de ESTA canción, corto
 * («+5»; si solo cambia la cejilla, «C2»). Sin cambios, nada.
 */
export function transposeBadge(
  transpose: number,
  capoOverride: number | null | undefined,
): string | undefined {
  if (transpose) return transposeLabel(transpose);
  if (capoOverride !== null && capoOverride !== undefined)
    return `C${capoOverride}`;
  return undefined;
}

/**
 * Botón del menú de acciones.
 *
 * Vive FUERA de `SongControls` a propósito: definido dentro, React lo trataba
 * como un tipo de componente nuevo en cada render y desmontaba y volvía a
 * montar todo el menú (perdiendo estado y animaciones por el camino). Es lo que
 * señala la regla `react-hooks/static-components` del React Compiler.
 */
function ActionButton({
  icon,
  label,
  onPress,
  isActive = false,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  onPress: () => void;
  isActive?: boolean;
}) {
  const t = useTheme();
  return (
    <PressableFeedback
      style={[
        styles.actionButton,
        isActive && { backgroundColor: t.accentSoft },
      ]}
      onPress={() => {
        h.tap();
        onPress();
      }}
      accessibilityRole="menuitem"
      accessibilityLabel={label}
      accessibilityState={isActive ? { selected: true } : undefined}
    >
      <PressableFeedback.Highlight />
      <MaterialIcons
        name={icon}
        size={20}
        color={isActive ? t.accentText : t.textSecondary}
      />
      <Text
        style={[
          styles.actionButtonText,
          { color: isActive ? t.accentText : t.text },
          isActive && styles.actionButtonTextActive,
        ]}
      >
        {label}
      </Text>
    </PressableFeedback>
  );
}

const SongControls: React.FC<SongControlsProps> = ({
  chordsVisible,
  hasArrangements = false,
  arrangementsVisible = true,
  onToggleArrangements,
  hasRepeats = false,
  compactView = false,
  onToggleCompact,
  view,
  currentTranspose,
  currentFontSizeEm,
  currentFontFamily,
  availableFonts,
  notation,
  onToggleChords,
  onSetTranspose,
  onSetFontSize,
  onSetFontFamily,
  onToggleNotation,
  onCopyLyrics,
  onOpenNotes,
  notesCount = 0,
  songTitle,
  songFilename,
  songAuthor,
  songKey,
  songCapo,
  songInfo,
  songContent,
  firebaseCategory,
  currentCapoOverride,
  onSetCapoOverride,
  transposeScope,
  transposeMine,
  onOverlayChange,
  leadingItems = [],
  trailingItems = [],
  barMaxWidth,
  hidden = false,
  menuRight,
  onReaderMode,
  tunerInMenu = false,
}) => {
  const [showActionButtons, setShowActionButtons] = useState(false);
  const [showTransposeBottomSheet, setShowTransposeBottomSheet] =
    useState(false);
  const [showFontPanel, setShowFontPanel] = useState(false);
  const [showReportBugsModal, setShowReportBugsModal] = useState(false);
  const { isAdmin, lapsed } = useAdminStatus();
  const [askCode, setAskCode] = useState(false);
  // En el directo y en algunas listas la canción llega sin su categoría: se
  // busca en el cantoral (sin ella, «Editar canción» desaparecía).
  const editCategory = songFilename
    ? firebaseCategory || catalogCategory(songFilename)
    : undefined;
  const openEditor = () =>
    openCantoral('SongEditor', {
      filename: songFilename,
      firebaseCategory: editCategory,
    });
  const openWebEditor = (category: string, filename: string) =>
    openSongInWebEditor(category, filename).catch((e) => {
      logger.warn('editor web: no se abre', e);
      toast.show({ variant: 'danger', label: 'No se ha podido abrir la web' });
    });
  const saveKey = useSaveKeyToCantoral(
    {
      title: songTitle,
      filename: songFilename,
      category: firebaseCategory,
      key: songKey,
      content: songContent,
    },
    currentTranspose,
    onSetTranspose,
    notation,
  );
  const scheme = useColorScheme();
  const { toast } = useToast();
  const isDark = scheme === 'dark';
  const t = useTheme();
  // El FAB va por encima de la barra de pestañas flotante.
  const tabBarClearance = useTabBarClearance();
  const largeText = useLargeText();
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Lo que queda entre la cabecera (~56) y el FAB (56 + 12 de margen).
  const menuMaxHeight = Math.max(
    200,
    windowHeight - insets.top - 56 - (tabBarClearance + 8) - 56 - 12 - 16,
  );
  const layout = useResponsiveLayout();
  // Visibilidad del menú (0 cerrado → 1 abierto). El menú se queda MONTADO y
  // solo se desvanece: antes se montaba y desmontaba con `entering`/`exiting`,
  // y al cerrarse el contenedor (pegado abajo y con la altura del menú) se
  // encogía de golpe; la copia que Reanimated deja para la animación de salida
  // se quedaba en su sitio relativo al padre, o sea, desplazada hacia abajo
  // tanto como medía el menú: se veía «caer» por encima del botón.
  const menuAnim = useSharedValue(0);
  const reducedMotion = useReducedMotion();

  // En iPad / web amplio el contenido del SongDetail está centrado con
  // `contentMaxWidth`. Alineamos el FAB con el borde derecho de ese
  // contenedor centrado en vez de pegarlo al borde de la pantalla para
  // que visualmente "pertenezca" a la card de la canción.
  const fabRightOffset =
    menuRight ??
    (layout.isWide && layout.width > layout.contentMaxWidth
      ? (layout.width - layout.contentMaxWidth) / 2 + 16
      : 16);

  // Lo que dice el botón cerrado. Antes eran dos puntitos sin explicar: uno
  // rojo de «hay algo cambiado» que se encendía también con la notación
  // inglesa o la letra grande —preferencias GLOBALES, así que salía en todas
  // las canciones para siempre— y otro de «tiene arreglos», que ya se ven en
  // la propia letra. Ahora solo se avisa de lo que es de ESTA canción y no se
  // ve al bajar por ella: el tono y la cejilla cambiados, con su valor.
  const hasCapoOverride =
    currentCapoOverride !== null && currentCapoOverride !== undefined;
  const fontChanged =
    currentFontSizeEm !== DEFAULT_FONT_SIZE_EM ||
    (availableFonts.length > 0 &&
      currentFontFamily !== availableFonts[0].cssValue);
  // En el iPad (y la web ancha) sobra sitio: cada botón dice qué es, que
  // ⇅ Tт ⛶ sueltos no se entienden. Con «Siguiente · …» (que se queda lo que
  // sobre) no: ahí los títulos de la lista mandan.
  const wideLabels =
    layout.isWide && ![...leadingItems, ...trailingItems].some((it) => it.grow);
  const songBadge = [
    currentTranspose !== 0 ? transposeLabel(currentTranspose) : null,
    hasCapoOverride ? `C${currentCapoOverride}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const setMenuOpen = useCallback(
    (toOpen: boolean) => {
      if (toOpen) {
        h.menuOpen();
      } else {
        h.menuClose();
      }
      setShowActionButtons(toOpen);
      // Muelle con `dampingRatio` explícito: el `{ damping: 6, mass: 1 }` de
      // antes, con los defaults de Reanimated 4 (stiffness 900), oscilaba con
      // ζ≈0,1 — el «+» se pasaba de 45° a casi 80° y tardaba un segundo.
      menuAnim.set(
        withTiming(toOpen ? 1 : 0, {
          duration: durations.quick,
          easing: motionEasings.out,
        }),
      );
    },
    [menuAnim],
  );
  const toggleMenu = () => setMenuOpen(!showActionButtons);

  // Web: Esc cierra el menú, como tocar el velo. Si hay una hoja o un modal
  // encima, ese Esc es suyo (lo cierra la pila de overlays): uno cada vez.
  const sheetOpen =
    showTransposeBottomSheet || showFontPanel || showReportBugsModal || askCode;
  useKeyboardShortcut('escape', () => setMenuOpen(false), {
    disabled: !showActionButtons || sheetOpen,
    preventDefault: false,
  });

  const overlayOpen = showActionButtons || sheetOpen;
  useEffect(() => {
    onOverlayChange?.(overlayOpen);
  }, [overlayOpen, onOverlayChange]);

  // Android: con el menú abierto, el atrás lo cierra (como tocar el velo) en
  // vez de salir de la canción. Por foco: con la pantalla completa encima, el
  // atrás es de ella.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android' || !showActionButtons) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setMenuOpen(false);
        return true;
      });
      return () => sub.remove();
    }, [showActionButtons, setMenuOpen]),
  );

  // Opacidad, un desplazamiento corto y un poco de escala, todo desde el «⋯»
  // (`transformOrigin` abajo a la derecha): el menú sale del botón que lo
  // abre. Sin entradas encadenadas por ítem. Con «reducir movimiento», solo
  // la opacidad.
  const menuStyle = useAnimatedStyle(() => {
    const p = menuAnim.get();
    return {
      opacity: p,
      transform: reducedMotion
        ? []
        : [
            { translateY: (1 - p) * spacing.sm },
            { scale: MENU_SCALE_FROM + (1 - MENU_SCALE_FROM) * p },
          ],
    };
  });
  const scrimStyle = useAnimatedStyle(() => ({ opacity: menuAnim.get() }));

  useEffect(() => {
    return () => {
      setShowActionButtons(false);
      setShowTransposeBottomSheet(false);
      setShowFontPanel(false);
      setShowReportBugsModal(false);
    };
  }, []);

  const handleOpenTransposeBottomSheet = () =>
    setShowTransposeBottomSheet(true);
  const handleOpenFontPanel = () => setShowFontPanel(true);

  const handleReportSuccess = () => {
    toast.show({
      variant: 'success',
      label: 'Gracias por tu aviso. Lo revisaremos pronto',
      actionLabel: 'OK',
      onActionPress: ({ hide }) => hide(),
    });
  };

  const handleSetTranspose = (semitones: number) => {
    onSetTranspose(semitones);
  };

  return (
    <>
      {/* Velo: siempre montado, solo atrapa toques con el menú abierto. */}
      {hidden ? null : (
        <Animated.View
          style={[styles.scrim, scrimStyle]}
          pointerEvents={showActionButtons ? 'auto' : 'none'}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setMenuOpen(false)}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </Animated.View>
      )}

      {/* FAB & Action Menu */}
      {hidden ? null : (
        <View
          style={[
            styles.fabContainer,
            {
              bottom: tabBarClearance + BOTTOM_BAR_SPACE + 4,
              right: fabRightOffset,
            },
          ]}
          pointerEvents="box-none"
        >
          {/* Siempre montado (ver `menuAnim`): cerrado no ocupa toques ni se
            lee con el lector de pantalla, pero tampoco cambia la altura del
            contenedor, que es lo que descolocaba la animación de cierre. */}
          <Animated.View
            style={[
              styles.menuContainer,
              {
                backgroundColor: t.cardRaised,
                borderColor: t.separator,
              },
              isDark && styles.menuContainerDark,
              menuStyle,
            ]}
            pointerEvents={showActionButtons ? 'auto' : 'none'}
            accessibilityElementsHidden={!showActionButtons}
            importantForAccessibility={
              showActionButtons ? 'auto' : 'no-hide-descendants'
            }
            aria-hidden={!showActionButtons}
          >
            {/* Con la letra del sistema grande las 8-10 opciones no caben
              encima del botón y las de arriba se salían de la pantalla: el
              menú pasa a hacer scroll dentro de la altura que queda. */}
            <SheetScrollView
              scrollEnabled={largeText}
              style={largeText ? { maxHeight: menuMaxHeight } : undefined}
              showsVerticalScrollIndicator={largeText}
            >
              {/* Lo frecuente (tono, apuntes, letra y vista, quitar menús y
                el afinador) ya está en la barra: aquí, lo de vez en cuando.
                Primero, cómo se ve la hoja; luego, lo que se hace con ella. */}
              <ActionButton
                icon={chordsVisible ? 'music-off' : 'music-note'}
                label={chordsVisible ? 'Ocultar acordes' : 'Mostrar acordes'}
                onPress={onToggleChords}
                isActive={!chordsVisible}
              />
              <ActionButton
                icon="translate"
                label={
                  notation === 'ES' ? 'Acordes en inglés' : 'Acordes en español'
                }
                onPress={onToggleNotation}
                isActive={notation !== 'ES'}
              />
              {hasRepeats && onToggleCompact && (
                <ActionButton
                  icon={compactView ? 'unfold-more' : 'unfold-less'}
                  label={
                    compactView
                      ? 'Desplegar estribillos'
                      : 'Plegar estribillos repetidos'
                  }
                  onPress={onToggleCompact}
                  isActive={compactView}
                />
              )}
              {hasArrangements && onToggleArrangements && (
                <ActionButton
                  icon="auto-awesome"
                  label={
                    arrangementsVisible
                      ? 'Ocultar arreglos'
                      : 'Mostrar arreglos'
                  }
                  onPress={onToggleArrangements}
                  isActive={!arrangementsVisible}
                />
              )}
              {/* El afinador, en hoja encima de la canción. */}
              {tunerInMenu ? (
                <ActionButton
                  icon="graphic-eq"
                  label="Afinar la guitarra"
                  onPress={() => {
                    setMenuOpen(false);
                    openCantoral('Tuner');
                  }}
                />
              ) : null}

              <View
                style={[styles.menuDivider, { backgroundColor: t.separator }]}
              />

              <ActionButton
                icon="content-copy"
                label="Copiar letra"
                onPress={() => {
                  onCopyLyrics();
                  toast.show({ label: 'Letra copiada' });
                }}
              />
              {Platform.OS === 'web' && !!songContent && (
                <ActionButton
                  icon="print"
                  label="Imprimir"
                  onPress={() => {
                    // La hoja en papel, como el PDF de la playlist: con el
                    // tono, la cejilla y la vista que se tienen ahora.
                    const html = buildSongPrintHtml(
                      {
                        title: songTitle ?? '',
                        author: songAuthor,
                        key: songKey,
                        capo: songCapo,
                        capoOverride: currentCapoOverride,
                        content: songContent,
                        transpose: currentTranspose,
                      },
                      {
                        notation,
                        showChords: chordsVisible,
                        compact: compactView,
                        chorusStyle: view?.chorusStyle,
                        chorusLabel: view?.chorusLabel,
                        verseNumbers: view?.verseNumbers,
                      },
                    );
                    if (!printHtmlInNewWindow(html)) {
                      toast.show({
                        label: 'Permite las ventanas emergentes para imprimir',
                      });
                    }
                  }}
                />
              )}
              {(isAdmin || lapsed) && !!editCategory && (
                <ActionButton
                  icon="edit"
                  label="Editar canción"
                  onPress={() => {
                    setMenuOpen(false);
                    if (isAdmin) openEditor();
                    else setAskCode(true);
                  }}
                />
              )}
              {(isAdmin || lapsed) && !!songFilename && !!editCategory && (
                // Sin pedir el código aunque haya caducado: allí se entra con
                // usuario propio.
                <ActionButton
                  icon="open-in-new"
                  label="Editar en la web"
                  onPress={() => {
                    setMenuOpen(false);
                    void openWebEditor(editCategory, songFilename);
                  }}
                />
              )}
              <ActionButton
                icon="bug-report"
                label="Avisar de un error"
                onPress={() => setShowReportBugsModal(true)}
              />
            </SheetScrollView>
          </Animated.View>
        </View>
      )}

      {/* Barra inferior (T-05: sin FAB). Lo frecuente, a un toque y en este
          orden (usuario, 05/12/2026): lo que tocas (tono y apuntes, juntos),
          cómo lo ves (letra y vista, quitar menús) y el afinador. Lo de la
          pantalla (lista, ⏮ ⏭, consola) delante y detrás, y el resto
          (acordes, pantalla completa…) en «⋯», que no se mueve aunque la
          barra se deslice. Sin palabras: lo cambiado de ESTA canción va en la
          insignia del icono. */}
      {hidden ? null : (
        <BottomBar
          maxWidth={barMaxWidth}
          items={[
            ...leadingItems,
            {
              key: 'transpose',
              icon: 'swap-vert',
              // Con texto (iPad), lo cambiado va escrito («Tono +2») y en
              // ámbar; sin él, en la insignia del icono.
              ...(wideLabels
                ? {
                    label: songBadge ? `Tono ${songBadge}` : 'Tono',
                    showLabel: true,
                    active: !!songBadge,
                  }
                : {
                    label: songBadge
                      ? `Tono y cejilla · ${songBadge}`
                      : 'Tono y cejilla',
                    badge: transposeBadge(
                      currentTranspose,
                      currentCapoOverride,
                    ),
                  }),
              onPress: handleOpenTransposeBottomSheet,
            },
            ...(onOpenNotes
              ? [
                  {
                    key: 'notes',
                    icon: 'edit-note' as const,
                    label: notesCount ? `Apuntes (${notesCount})` : 'Apuntes',
                    showLabel: wideLabels,
                    badge:
                      notesCount && !wideLabels
                        ? String(notesCount)
                        : undefined,
                    onPress: () => {
                      setMenuOpen(false);
                      onOpenNotes();
                    },
                  },
                ]
              : []),
            {
              key: 'font',
              icon: 'text-fields',
              label: 'Letra y vista',
              showLabel: wideLabels,
              active: fontChanged,
              onPress: handleOpenFontPanel,
            },
            ...(onReaderMode
              ? [
                  {
                    key: 'reader',
                    icon: 'fit-screen' as const,
                    label: wideLabels
                      ? 'Solo la letra'
                      : 'Solo la letra: quitar los menús',
                    showLabel: wideLabels,
                    onPress: () => {
                      setMenuOpen(false);
                      onReaderMode();
                    },
                  },
                ]
              : []),
            ...(tunerInMenu
              ? []
              : [
                  {
                    key: 'tuner',
                    icon: 'graphic-eq' as const,
                    label: 'Afinador',
                    showLabel: wideLabels,
                    onPress: () => openCantoral('Tuner'),
                  },
                ]),
            {
              key: 'more',
              icon: showActionButtons ? 'close' : 'more-horiz',
              label: showActionButtons
                ? 'Cerrar opciones de la canción'
                : 'Más opciones de la canción',
              active: showActionButtons,
              pin: true,
              onPress: toggleMenu,
            },
            ...trailingItems,
          ]}
        />
      )}

      <SongFontBottomSheet
        visible={showFontPanel}
        onClose={() => setShowFontPanel(false)}
        availableFonts={availableFonts}
        currentFontSize={currentFontSizeEm}
        currentFontFamily={currentFontFamily}
        onSetFontSize={onSetFontSize}
        onSetFontFamily={onSetFontFamily}
        chordsVisible={chordsVisible}
        onToggleChords={onToggleChords}
        view={view}
      />

      <TransposeBottomSheet
        visible={showTransposeBottomSheet}
        onClose={() => setShowTransposeBottomSheet(false)}
        currentTranspose={currentTranspose}
        onSetTranspose={handleSetTranspose}
        songKey={songKey}
        notation={notation}
        originalCapo={songCapo}
        currentCapoOverride={currentCapoOverride}
        onSetCapoOverride={onSetCapoOverride}
        scope={transposeScope}
        mine={transposeMine}
        cantoral={saveKey}
      />

      <AdminCodeSheet
        visible={askCode}
        onClose={() => setAskCode(false)}
        onDone={openEditor}
      />
      <ReportBugsModal
        visible={showReportBugsModal}
        onClose={() => setShowReportBugsModal(false)}
        songTitle={songTitle}
        songFilename={songFilename}
        songAuthor={songAuthor}
        songKey={songKey}
        songCapo={songCapo}
        songInfo={songInfo}
        songContent={songContent}
        firebaseCategory={firebaseCategory}
        onSuccess={handleReportSuccess}
      />
    </>
  );
};

/** El menú «⋯» crece desde el botón; nunca desde cero. */
const MENU_SCALE_FROM = 0.96;

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.3)',
    zIndex: 999,
  },
  fabContainer: {
    position: 'absolute',
    right: 16,
    alignItems: 'flex-end',
    zIndex: 1000,
  },
  // El menú «⋯»: la superficie elevada de la casa con su contorno (antes,
  // blanco con el azul de MCM App al marcar algo).
  menuContainer: {
    transformOrigin: 'bottom right',
    marginBottom: spacing.sm,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
    minWidth: 236,
    ...Platform.select({
      web: {
        boxShadow: '0 8px 32px rgba(0,0,0,0.18), 0 1px 4px rgba(0,0,0,0.08)',
      },
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.18,
        shadowRadius: 24,
        elevation: 8,
      },
    }),
  },
  // En oscuro la sombra no separa: la hace el contorno, y la sombra se
  // oscurece para que el menú «flote» sobre la letra.
  menuContainerDark: {
    ...Platform.select({
      web: { boxShadow: '0 8px 32px rgba(0,0,0,0.5)' },
      default: { shadowOpacity: 0.5 },
    }),
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: spacing.xs,
    marginHorizontal: spacing.md,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: TouchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  actionButtonText: {
    ...typography.body,
  },
  actionButtonTextActive: {
    fontWeight: '600',
  },
});

export default SongControls;

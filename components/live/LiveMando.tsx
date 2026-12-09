/**
 * **Modo mando**: dirigir el directo a pantalla completa, sin la letra.
 * Pensado para llevar dos aparatos: un iPad con la letra («Solo la letra»,
 * siguiendo el directo: cero toques) y otro —un iPhone u otro iPad— solo
 * para mandar: la canción que suena con ‹ ›, «En esta canción», avisos a
 * todos, «Ahora hacemos…», la cuenta atrás, quién está y la Lista para saltar
 * o reordenar.
 *
 * Se abre con el botón ⤢ junto a la ✕ de la consola del Atril y se cierra
 * con «Letra». Va dentro del Atril, así que cambiar de canción desde aquí es
 * lo mismo que hacerlo desde la letra: se publica a todos.
 *
 * Se adapta al sitio (`utils/liveMando.ts`): dos columnas (Lista | consola)
 * en el iPad y en horizontal; en el móvil en vertical, «Directo» o «Lista».
 * Las flechas van siempre abajo, a 56 pt (zona del pulgar). La pantalla no
 * se apaga mientras está abierto.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeepAwake } from 'expo-keep-awake';
import { allowRotation } from '@/utils/orientation';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import LiveDot from '@/components/live/LiveDot';
import { LiveConsoleBody } from '@/components/live/LiveConsolePanel';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { useTheme } from '@/hooks/useTheme';
import { useNow } from '@/hooks/useNow';
import { useLive } from '@/contexts/LiveContext';
import { presenceSummary } from '@/services/live/protocol';
import { followersLine, mandoLayout } from '@/utils/liveMando';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

type Tab = 'consola' | 'lista';

export interface LiveMandoProps {
  visible: boolean;
  onClose: () => void;
  /** La Lista del Atril a este ancho (sin ✕); `null` si no hay lista. */
  renderList: ((width: number) => React.ReactNode) | null;
  currentTitle: string;
  nextTitle?: string;
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  /** Hojas que se abren desde el mando (el buscador de la Lista). */
  children?: React.ReactNode;
}

export default function LiveMando(props: LiveMandoProps) {
  if (!props.visible) return null;
  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={props.onClose}
      supportedOrientations={[
        'portrait',
        'portrait-upside-down',
        'landscape-left',
        'landscape-right',
      ]}
    >
      <MandoScreen {...props} />
      {props.children}
    </Modal>
  );
}

function MandoScreen({
  onClose,
  renderList,
  currentTitle,
  nextTitle,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
}: LiveMandoProps) {
  useKeepAwake('modo-mando');
  // En el móvil también se puede girar (dos columnas en horizontal).
  useEffect(() => allowRotation(), []);
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const live = useLive();
  // Cuántos te siguen: la presencia caduca, así que se recuenta cada 15 s.
  const now = useNow(true, 15_000);
  const [tab, setTab] = useState<Tab>('consola');

  const layout = mandoLayout(width);
  const presence = presenceSummary(live.presence, now);
  const sideInsets = {
    paddingLeft: insets.left,
    paddingRight: insets.right,
  };

  const console = (
    <LiveConsoleBody
      bottomInset={spacing.md}
      contentStyle={styles.consoleContent}
    />
  );

  return (
    <View style={[styles.root, sideInsets]}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <LiveDot size={8} />
        <View style={styles.flex}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Diriges{live.masterPin ? ` · código ${live.masterPin}` : ''}
          </Text>
          <Text style={styles.headerMeta} numberOfLines={1}>
            {followersLine(presence.total)}
          </Text>
        </View>
        <PressableFeedback
          onPress={() => {
            h.tap();
            onClose();
          }}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Volver a la letra"
          hitSlop={8}
        >
          <PressableFeedback.Highlight />
          <MaterialIcons name="close-fullscreen" size={20} color={t.text} />
          <Text style={styles.backText}>Letra</Text>
        </PressableFeedback>
      </View>

      {layout.columns ? (
        <View style={styles.columns}>
          {renderList ? renderList(layout.listWidth) : null}
          <View style={styles.flex}>{console}</View>
        </View>
      ) : (
        <View style={styles.flex}>
          {renderList ? (
            <SegmentedControl<Tab>
              options={[
                { value: 'consola', label: 'Directo', icon: 'space-dashboard' },
                {
                  value: 'lista',
                  label: 'Lista',
                  icon: 'format-list-numbered',
                },
              ]}
              value={tab}
              onChange={setTab}
              accentColor={t.accent}
              style={styles.tabs}
              accessibilityLabel="Qué ver en el mando"
            />
          ) : null}
          {tab === 'lista' && renderList ? renderList(width) : console}
        </View>
      )}

      <View
        style={[
          styles.transport,
          { paddingBottom: Math.max(insets.bottom, spacing.sm) },
        ]}
      >
        <TransportButton
          icon="chevron-left"
          label="Canción anterior"
          onPress={onPrev}
          disabled={!hasPrev}
        />
        <View
          style={styles.nowBox}
          accessible
          accessibilityLabel={`Ahora: ${currentTitle}${
            nextTitle ? `. Siguiente: ${nextTitle}` : ''
          }`}
        >
          <Text style={styles.nowKicker}>Ahora</Text>
          <Text style={styles.nowTitle} numberOfLines={1}>
            {currentTitle}
          </Text>
          <Text style={styles.nowNext} numberOfLines={1}>
            {nextTitle ? `Siguiente · ${nextTitle}` : 'Es la última'}
          </Text>
        </View>
        <TransportButton
          icon="chevron-right"
          label={nextTitle ? `Siguiente: ${nextTitle}` : 'Canción siguiente'}
          onPress={onNext}
          disabled={!hasNext}
          strong
        />
      </View>
    </View>
  );
}

/** ‹ › del mando: 56 pt (directo, design.md §6); › en ámbar, es la de siempre. */
function TransportButton({
  icon,
  label,
  onPress,
  disabled,
  strong,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  onPress: () => void;
  disabled: boolean;
  strong?: boolean;
}) {
  const t = useTheme();
  const on = strong && !disabled;
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress();
      }}
      isDisabled={disabled}
      style={[
        transportStyles.button,
        { backgroundColor: on ? t.accent : t.cardRaised },
        disabled && transportStyles.disabled,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <PressableFeedback.Highlight />
      <MaterialIcons name={icon} size={32} color={on ? t.onAccent : t.text} />
    </PressableFeedback>
  );
}

const transportStyles = StyleSheet.create({
  button: {
    width: TouchTarget.live + spacing.md,
    height: TouchTarget.live,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  disabled: { opacity: 0.35 },
});

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: t.card },
    flex: { flex: 1, minWidth: 0 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.separator,
    },
    headerTitle: { ...typography.title, color: t.text },
    headerMeta: { ...typography.caption, color: t.textSecondary },
    back: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
      overflow: 'hidden',
    },
    backText: { ...typography.button, color: t.text },
    columns: { flex: 1, flexDirection: 'row' },
    tabs: { marginHorizontal: spacing.md, marginTop: spacing.sm },
    consoleContent: { paddingHorizontal: spacing.md },
    transport: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
      backgroundColor: t.background,
    },
    nowBox: { flex: 1, minWidth: 0, alignItems: 'center' },
    nowKicker: { ...typography.overline, color: t.textSecondary },
    nowTitle: { ...typography.title, color: t.text },
    nowNext: { ...typography.caption, color: t.textSecondary },
  });

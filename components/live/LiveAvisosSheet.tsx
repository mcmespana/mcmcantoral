/**
 * «Avisos» de quien dirige (`04-directo.md` §6, §10): los de 1 toque están
 * ya en la barra del directo; aquí, dirigirlos a un instrumento, escribir uno
 * libre, «Ahora: Puente», la cuenta atrás de bloque, apagar las reacciones,
 * compartir el directo y dejar de dirigir. Y siempre a mano la clave, el QR
 * y el «código para dirigir», para dárselo a quien vaya a co-dirigir (`09` §2).
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useLive } from '@/contexts/LiveContext';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import { useToast } from '@/contexts/AppToastContext';
import {
  INSTRUMENTOS,
  INSTRUMENTO_LABEL,
  type Aviso,
  type AvisoKind,
} from '@/services/live/protocol';
import { WEB_BASE_URL } from '@/constants/appLinks';
import { publicLyricsUrl } from '@/services/live/publicView';
import { openCantoral } from '@/utils/cantoralNavigation';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';
import { isChoirId } from '@/utils/choirIds';
import { confirmAsync } from '@/utils/confirmDialog';
import { leaveLiveCopy } from '@/hooks/useLeaveLive';
import { sectionsForCue } from '@/utils/liveSections';
import SheetScrollView from '@/components/sheet/sheetScroll';

/** Lo que se anuncia con «Ahora:» (el orden lo decide quien dirige). */
export const SECTION_CUES = [
  'Estribillo',
  'Estrofa 1',
  'Estrofa 2',
  'Estrofa 3',
  'Estrofa 4',
  'Puente',
  'Final',
];

const COUNTDOWNS_MIN = [1, 2, 5];
/** Cuánto se queda el ✓ en el aviso que se acaba de mandar. */
const SENT_MS = 1_500;
/** Lado del QR para seguir (se escanea desde otro móvil a un brazo). */
const QR_SIZE = 200;

function hhmm(at: number): string {
  const d = new Date(at);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function LiveAvisosSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const live = useLive();
  const choir = useChoirSession();
  const config = useCantoralConfig();
  const { toast } = useToast();
  const [to, setTo] = useState<Aviso['to']>('todos');
  const [kind, setKind] = useState<AvisoKind>('cinta');
  const [text, setText] = useState('');
  const [cdLabel, setCdLabel] = useState('Cambio de bloque');
  const [showQr, setShowQr] = useState(false);
  const [showPublicQr, setShowPublicQr] = useState(false);
  const [sentId, setSentId] = useState<string | null>(null);
  useEffect(() => {
    if (!sentId) return;
    const id = setTimeout(() => setSentId(null), SENT_MS);
    return () => clearTimeout(id);
  }, [sentId]);

  const state = live.view.state;
  const code = choir.code ?? live.localSession?.key ?? '';
  const sent = live.view.avisos.slice(-5).reverse();
  // Terminar se pregunta, como en la banda y en la consola (`useLeaveLive`):
  // antes, desde aquí, se acababa para todos de un toque.
  const leaveCopy = leaveLiveCopy(true, choir.isOwner);
  const leave = async () => {
    h.tap();
    if (leaveCopy.title) {
      const ok = await confirmAsync({
        title: leaveCopy.title,
        message: leaveCopy.message ?? '',
        confirmLabel: leaveCopy.confirm ?? leaveCopy.label,
        destructive: true,
      });
      if (!ok) return;
    }
    onClose();
    void live.end();
  };
  // Las secciones de la canción que suena (si no, las de siempre, sin
  // resaltar: solo la cinta).
  const content = state?.song?.content;
  const cues = useMemo(() => {
    const own = sectionsForCue(content);
    return own.length
      ? own
      : SECTION_CUES.map((label) => ({ index: -1, label }));
  }, [content]);

  const send = (a: { kind: AvisoKind; text: string; preset?: string }) => {
    h.tap();
    live.sendAviso({ ...a, to });
  };

  const followUrl = isChoirId(code)
    ? `${WEB_BASE_URL}/coro?coro=${code}`
    : `${WEB_BASE_URL}/coro?c=${code}`;
  const share = () => {
    const url = followUrl;
    if (Platform.OS === 'web') {
      void Clipboard.setStringAsync(url);
      toast.show({ label: 'Enlace copiado' });
    } else {
      Share.share({ message: `Sigue el directo:\n${url}` }).catch(() => {});
    }
  };

  // La letra para el público (`/letra`): solo si el directo va por la nube
  // (la wifi del coro no llega a los móviles de la calle).
  const cloud = !!choir.code;
  const publicUrl = publicLyricsUrl(code, config.event?.liveKey);
  const sharePublic = () => {
    if (Platform.OS === 'web') {
      void Clipboard.setStringAsync(publicUrl);
      toast.show({ label: 'Enlace de la letra copiado' });
    } else {
      Share.share({
        message: `La letra de lo que está sonando:\n${publicUrl}`,
      }).catch(() => {});
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Directo">
      <SheetScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <Text style={styles.label}>¿A quién?</Text>
        <SheetScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {(['todos', ...INSTRUMENTOS] as const).map((i) => (
            <Chip
              key={i}
              label={i === 'todos' ? 'Todos' : INSTRUMENTO_LABEL[i]}
              active={to === i}
              onPress={() => setTo(i)}
              styles={styles}
            />
          ))}
        </SheetScrollView>

        <View style={styles.grid}>
          {config.livePresets.map((p) => (
            <PressableFeedback
              key={p.id}
              onPress={() => {
                send({ kind: p.kind, text: p.text, preset: p.id });
                setSentId(p.id);
              }}
              style={styles.tile}
              accessibilityRole="button"
              accessibilityLabel={`Mandar: ${p.text}`}
              accessibilityHint={sentId === p.id ? 'Mandado' : undefined}
            >
              <PressableFeedback.Highlight />
              {sentId === p.id ? (
                <MaterialIcons name="check" size={18} color={t.success} />
              ) : p.kind === 'destello' ? (
                <MaterialIcons name="flash-on" size={18} color={t.accentText} />
              ) : null}
              <Text style={styles.tileText} numberOfLines={2}>
                {p.text}
              </Text>
            </PressableFeedback>
          ))}
        </View>

        <Text style={styles.label}>Aviso libre</Text>
        <SegmentedControl<AvisoKind>
          options={[
            { value: 'cinta', label: 'Cinta', icon: 'short-text' },
            { value: 'destello', label: 'Destello', icon: 'flash-on' },
          ]}
          value={kind === 'cuenta' ? 'cinta' : kind}
          onChange={setKind}
          accessibilityLabel="Cómo se ve el aviso"
        />
        <View style={styles.inputRow}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Escribe el aviso…"
            placeholderTextColor={t.textMuted}
            style={styles.input}
            maxLength={80}
            returnKeyType="send"
            onSubmitEditing={() => {
              if (!text.trim()) return;
              send({ kind, text });
              setText('');
            }}
            accessibilityLabel="Texto del aviso"
          />
          <PressableFeedback
            onPress={() => {
              if (!text.trim()) return;
              send({ kind, text });
              setText('');
            }}
            isDisabled={!text.trim()}
            style={[styles.sendButton, !text.trim() && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel="Mandar aviso"
          >
            <PressableFeedback.Highlight />
            <MaterialIcons name="send" size={24} color={t.onAccent} />
          </PressableFeedback>
        </View>

        <Text style={styles.label}>Ahora hacemos…</Text>
        <View style={styles.chipsWrap}>
          {cues.map((c) => (
            <Chip
              key={`${c.index}-${c.label}`}
              label={c.label}
              active={
                state?.sectionCue?.label === c.label &&
                state.sectionCue.section === c.index
              }
              onPress={() => {
                h.tap();
                live.cueSection(c.index, c.label);
              }}
              styles={styles}
            />
          ))}
          {state?.section != null ? (
            <Chip
              label="Quitar"
              onPress={() => live.cueSection(null)}
              styles={styles}
            />
          ) : null}
        </View>

        <Text style={styles.label}>Cuenta atrás</Text>
        <TextInput
          value={cdLabel}
          onChangeText={setCdLabel}
          style={styles.input}
          maxLength={40}
          accessibilityLabel="Texto de la cuenta atrás"
        />
        <View style={[styles.chipsWrap, styles.mt]}>
          {COUNTDOWNS_MIN.map((m) => (
            <Chip
              key={m}
              label={`${m} min`}
              onPress={() => {
                h.tap();
                live.startCountdown(cdLabel.trim() || 'Empezamos', m * 60_000);
              }}
              styles={styles}
            />
          ))}
          {state?.countdown ? (
            <Chip
              label="Quitar"
              onPress={() => live.clearCountdown()}
              styles={styles}
            />
          ) : null}
        </View>

        <Text style={styles.label}>Reacciones</Text>
        <SegmentedControl<'on' | 'off'>
          options={[
            { value: 'on', label: 'Encendidas' },
            { value: 'off', label: 'Apagadas para todos' },
          ]}
          value={state?.reactionsOff ? 'off' : 'on'}
          onChange={(v) => live.setReactionsOff(v === 'off')}
          accessibilityLabel="Reacciones del directo"
        />

        {sent.length ? (
          <>
            <Text style={styles.label}>Mandados</Text>
            {sent.map((a) => (
              <Text key={a.id} style={styles.sent} numberOfLines={1}>
                <Text style={styles.tabular}>{hhmm(a.at)}</Text>
                {'  '}
                {a.to && a.to !== 'todos'
                  ? `${INSTRUMENTO_LABEL[a.to] ?? a.to}: `
                  : ''}
                {a.text}
              </Text>
            ))}
          </>
        ) : null}

        {code ? (
          <>
            <Text style={styles.label}>Para dirigir con alguien</Text>
            <View style={styles.keys}>
              <View style={styles.keyBox}>
                <Text style={styles.keyLabel}>Clave</Text>
                <Text style={styles.keyValue} selectable>
                  {code}
                </Text>
              </View>
              {/* Sin el código (lo tiene quien abrió): lo dice la ayuda,
                  sin una caja con «—». */}
              {live.masterPin ? (
                <View style={styles.keyBox}>
                  <Text style={styles.keyLabel}>Código para dirigir</Text>
                  <Text style={styles.keyValue} selectable>
                    {live.masterPin}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.help}>
              {live.masterPin
                ? 'Para seguir basta la clave o el QR. El código dáselo solo a quien vaya a dirigir contigo.'
                : 'Para seguir basta la clave o el QR. El código lo tiene quien abrió el directo.'}
            </Text>
            <Chip
              label={showQr ? 'Ocultar el QR' : 'Ver el QR para seguir'}
              active={showQr}
              onPress={() => {
                h.select();
                setShowQr((v) => !v);
              }}
              styles={styles}
            />
            {showQr ? (
              <View style={styles.qr}>
                {/* Negro sobre blanco siempre: un QR invertido no lo lee
                    cualquier cámara. */}
                <QRCode
                  value={followUrl}
                  size={QR_SIZE}
                  color="#000"
                  backgroundColor="#fff"
                />
              </View>
            ) : null}
          </>
        ) : null}

        {code && cloud ? (
          <>
            <Text style={styles.label}>Para el público</Text>
            <Text style={styles.help}>
              Con este QR, el público ve en su móvil la letra de lo que suena,
              sin acordes. Imprímelo o ponlo en la pantalla.
            </Text>
            <Chip
              label={showPublicQr ? 'Ocultar el QR' : 'Ver el QR de la letra'}
              active={showPublicQr}
              onPress={() => {
                h.select();
                setShowPublicQr((v) => !v);
              }}
              styles={styles}
            />
            {showPublicQr ? (
              <View style={styles.qr}>
                <QRCode
                  value={publicUrl}
                  size={QR_SIZE}
                  color="#000"
                  backgroundColor="#fff"
                />
                <Text style={styles.qrUrl} selectable>
                  {publicUrl.replace(/^https:\/\//, '')}
                </Text>
              </View>
            ) : null}
          </>
        ) : null}

        <View style={styles.actions}>
          {code ? (
            <Action
              icon="ios-share"
              label={`Compartir el directo (${code})`}
              onPress={share}
              styles={styles}
              color={t.text}
            />
          ) : null}
          {code && cloud ? (
            <Action
              icon="lyrics"
              label="Compartir la letra para el público"
              onPress={sharePublic}
              styles={styles}
              color={t.text}
            />
          ) : null}
          {live.serving ? (
            <Action
              icon="router"
              label="Modo equipo base"
              onPress={() => {
                onClose();
                openCantoral('EquipoBase');
              }}
              styles={styles}
              color={t.text}
            />
          ) : null}
          <Action
            icon="logout"
            label={leaveCopy.label}
            onPress={() => void leave()}
            styles={styles}
            color={t.danger}
          />
        </View>
      </SheetScrollView>
    </BottomSheet>
  );
}

type Styles = ReturnType<typeof createStyles>;

function Chip({
  label,
  active,
  onPress,
  styles,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  styles: Styles;
}) {
  return (
    <PressableFeedback
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      accessibilityLabel={label}
    >
      <PressableFeedback.Highlight />
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </PressableFeedback>
  );
}

function Action({
  icon,
  label,
  onPress,
  styles,
  color,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  onPress: () => void;
  styles: Styles;
  color: string;
}) {
  return (
    <PressableFeedback
      onPress={onPress}
      style={styles.action}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <PressableFeedback.Highlight />
      <MaterialIcons name={icon} size={22} color={color} />
      <Text style={[styles.actionText, { color }]}>{label}</Text>
    </PressableFeedback>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: { paddingBottom: spacing.xl },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
    },
    chips: { gap: spacing.sm },
    chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    chip: {
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    chipActive: { backgroundColor: t.accentSoft },
    chipText: { ...typography.subhead, color: t.text, fontWeight: '600' },
    chipTextActive: { color: t.accentText },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    tile: {
      flexBasis: '47%',
      flexGrow: 1,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.md,
      borderRadius: radii.lg,
      backgroundColor: t.cardRaised,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      overflow: 'hidden',
    },
    tileText: { ...typography.button, color: t.text, flex: 1 },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    input: {
      ...typography.body,
      flex: 1,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.min,
    },
    sendButton: {
      width: TouchTarget.live,
      height: TouchTarget.live,
      borderRadius: radii.pillFull,
      backgroundColor: t.accent,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    disabled: { opacity: 0.4 },
    mt: { marginTop: spacing.sm },
    tabular: { fontVariant: ['tabular-nums'] },
    sent: {
      ...typography.subhead,
      color: t.textSecondary,
      paddingVertical: 2,
    },
    help: {
      ...typography.caption,
      color: t.textMuted,
      marginBottom: spacing.sm,
    },
    keys: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
    keyBox: {
      flex: 1,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      padding: spacing.md,
    },
    keyLabel: { ...typography.caption, color: t.textSecondary },
    keyValue: { ...typography.h2, color: t.text, letterSpacing: 4 },
    qr: {
      alignSelf: 'center',
      padding: spacing.md,
      marginTop: spacing.md,
      backgroundColor: '#fff',
      borderRadius: radii.lg,
    },
    qrUrl: {
      ...typography.caption,
      color: '#000',
      textAlign: 'center',
      marginTop: spacing.sm,
      maxWidth: QR_SIZE,
    },
    actions: { marginTop: spacing.lg, gap: spacing.xs },
    action: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.sm,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    actionText: { ...typography.body, fontWeight: '600' },
  });

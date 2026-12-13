/**
 * Escanear para abrir (`13-inventario-tecnico.md` I-08, F3): desde la
 * entrada y el inventario.
 *
 * - Un código conocido abre su ficha con la hoja de esa pieza.
 * - Uno desconocido ofrece **darlo de alta** con ese código o **ponérselo**
 *   a algo que ya está (el inventario en modo «elegir a qué»).
 *
 * Lo siguiente (navegar, abrir la hoja) espera a `onDismissed` del escáner:
 * en iOS un Modal que se presenta mientras otro se cierra se pierde.
 */
import React, { useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import CodeScanner, {
  type ScanFeedback,
} from '@/components/inventario/CodeScanner';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useInventarioIndex } from '@/hooks/useInventario';
import { cleanScan, piezaName, porCodigo } from '@/services/inventario';
import { openCantoral } from '@/utils/cantoralNavigation';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

type Next =
  | { kind: 'ficha'; fichaId: string; piezaId: string }
  | { kind: 'nuevo'; code: string }
  | null;

export function useEscanearAbrir(): { abrir: () => void; element: ReactNode } {
  const t = useTheme();
  const styles = createStyles(t);
  const ix = useInventarioIndex();
  const [scanning, setScanning] = useState(false);
  const [nuevo, setNuevo] = useState<string | null>(null);
  // El título se queda con el último código mientras la hoja se cierra.
  const [ultimo, setUltimo] = useState('');
  // Lo que toca al cerrarse el escáner (solo lo leen los manejadores).
  const next = useRef<Next>(null);

  const onCode = (raw: string): ScanFeedback => {
    const code = cleanScan(raw);
    const p = porCodigo(ix, code);
    if (p) {
      next.current = { kind: 'ficha', fichaId: p.f, piezaId: p.id };
      return { tone: 'ok', text: piezaName(ix, p), close: true };
    }
    next.current = { kind: 'nuevo', code };
    return {
      tone: 'warn',
      text: `«${code}» no es de nada todavía`,
      close: true,
    };
  };

  const onDismissed = () => {
    const n = next.current;
    next.current = null;
    if (!n) return;
    if (n.kind === 'ficha') {
      openCantoral('Ficha', { id: n.fichaId, pieza: n.piezaId });
    } else {
      setUltimo(n.code);
      setNuevo(n.code);
    }
  };

  // Lo elegido en la hoja se hace al acabar de cerrarse (navegar con la hoja
  // todavía en pantalla deja un fotograma raro en iOS).
  const after = useRef<(() => void) | null>(null);
  const pick = (fn: () => void) => {
    h.select();
    after.current = fn;
    setNuevo(null);
  };

  const element = (
    <>
      <CodeScanner
        visible={scanning}
        title="Escanear"
        subtitle="Una etiqueta del material o un QR MCM"
        onCode={onCode}
        onClose={() => setScanning(false)}
        onDismissed={onDismissed}
      />
      <BottomSheet
        visible={nuevo !== null}
        onClose={() => setNuevo(null)}
        onCloseComplete={() => {
          const fn = after.current;
          after.current = null;
          fn?.();
        }}
        title={`«${ultimo}» no es de nada todavía`}
      >
        <View style={styles.content}>
          <Row
            icon="add-circle-outline"
            title="Dar de alta con este código"
            text="Lo nuevo que lleva esta etiqueta."
            onPress={() => {
              const code = nuevo ?? '';
              pick(() => openCantoral('Alta', { code }));
            }}
            styles={styles}
            color={t.accentText}
          />
          <Row
            icon="label-outline"
            title="Ponérselo a algo que ya está"
            text="Eliges en el inventario la pieza que lleva la etiqueta."
            onPress={() => {
              const code = nuevo ?? '';
              pick(() => openCantoral('Inventario', { asignar: code }));
            }}
            styles={styles}
            color={t.textSecondary}
          />
        </View>
      </BottomSheet>
    </>
  );

  return {
    abrir: () => {
      h.select();
      next.current = null;
      setScanning(true);
    },
    element,
  };
}

function Row({
  icon,
  title,
  text,
  onPress,
  styles,
  color,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  text: string;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
  color: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={text}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <MaterialIcons name={icon} size={26} color={color} />
      <View style={styles.flex}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.text}>{text}</Text>
      </View>
      <MaterialIcons name="chevron-right" size={22} color={color} />
    </Pressable>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: { gap: spacing.sm, paddingBottom: spacing.md },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
      padding: spacing.md,
      borderRadius: radii.lg,
      backgroundColor: t.cardRaised,
    },
    pressed: { backgroundColor: t.accentSoft },
    flex: { flex: 1 },
    title: { ...typography.title, color: t.text },
    text: { ...typography.caption, color: t.textSecondary },
  });

/**
 * Nueva playlist en un toque (`12-playlists-y-eventos.md` §5): el nombre, con
 * sugerencias («Misa · dom 13 dic», «Ensayo · jue 11 dic»), y «Crear». Queda
 * activa y de destino del «+» y se abre, lista para añadirle canciones.
 * Nada de eventos aquí: lo del evento lo publica el cantoral.
 */
import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import { useTheme } from '@/hooks/useTheme';
import { useListVocab } from '@/hooks/useListVocab';
import { repertoriosStore, type Repertorio } from '@/services/repertorios';
import { isoDateLocal, targetSunday } from '@/utils/liturgicalDay';
import { shortDate } from '@/utils/repertorioMeta';
import { openCantoral } from '@/utils/cantoralNavigation';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

/** Nombres que se suelen poner: la misa del domingo que viene y el ensayo de hoy. */
export function playlistNameSuggestions(today: string): string[] {
  return [
    `Misa · ${shortDate(targetSunday(today))}`,
    `Ensayo · ${shortDate(today)}`,
  ];
}

export default function NewPlaylistSheet({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  /** Qué hacer con la nueva (por defecto, abrirla). */
  onCreated?: (rep: Repertorio) => void;
}) {
  const t = useTheme();
  const v = useListVocab();
  const styles = useMemo(() => createStyles(t), [t]);
  const [name, setName] = useState('');
  const created = useRef<Repertorio | null>(null);
  const suggestions = useMemo(
    () => playlistNameSuggestions(isoDateLocal()),
    // Se recalcula al abrir (el día cambia).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visible],
  );

  // Al abrir, en blanco (ajuste durante el render, sin efecto en cascada).
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) setName('');
  }

  const create = (raw?: string) => {
    const clean = (raw ?? name).trim() || suggestions[0];
    created.current = repertoriosStore.create(clean);
    h.success();
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={v.newOne}
      // Navegar cuando la hoja ya se ha ido (iOS: un Modal cada vez).
      onCloseComplete={() => {
        const rep = created.current;
        created.current = null;
        if (!rep) return;
        if (onCreated) onCreated(rep);
        else openCantoral('Repertorio', { id: rep.id });
      }}
    >
      <Text style={styles.help}>
        Para la misa, un ensayo… Lo que añadas con «+» irá aquí.
      </Text>
      <View style={styles.inputRow}>
        <TextInput
          autoFocus
          value={name}
          onChangeText={setName}
          placeholder={suggestions[0]}
          placeholderTextColor={t.textMuted}
          style={styles.input}
          returnKeyType="done"
          onSubmitEditing={() => create()}
          accessibilityLabel={`Nombre ${v.ofTheOne}`}
        />
        <PressableFeedback
          onPress={() => create()}
          style={styles.createButton}
          accessibilityRole="button"
          accessibilityLabel={`Crear ${v.theOne}`}
        >
          <PressableFeedback.Highlight />
          <Text style={styles.createText}>Crear</Text>
        </PressableFeedback>
      </View>
      <View style={styles.chips}>
        {suggestions.map((s) => (
          <PressableFeedback
            key={s}
            onPress={() => create(s)}
            style={styles.chip}
            accessibilityRole="button"
            accessibilityLabel={`Crear «${s}»`}
          >
            <PressableFeedback.Highlight />
            <Text style={styles.chipText}>{s}</Text>
          </PressableFeedback>
        ))}
      </View>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    help: {
      ...typography.subhead,
      color: t.textSecondary,
      marginBottom: spacing.md,
    },
    inputRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      alignItems: 'center',
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.sm,
    },
    input: {
      flex: 1,
      // En web un <input> tiene ancho propio y empujaba «Crear» fuera.
      minWidth: 0,
      ...typography.body,
      color: t.text,
      paddingHorizontal: spacing.sm,
      minHeight: TouchTarget.min,
    },
    createButton: {
      backgroundColor: t.accent,
      borderRadius: radii.pillFull,
      paddingHorizontal: spacing.lg,
      minHeight: TouchTarget.min,
      justifyContent: 'center',
      overflow: 'hidden',
    },
    createText: { ...typography.button, color: t.onAccent },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.md,
      marginBottom: spacing.sm,
    },
    chip: {
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      justifyContent: 'center',
      borderRadius: radii.pillFull,
      backgroundColor: t.accentSoft,
      overflow: 'hidden',
    },
    chipText: { ...typography.subhead, fontWeight: '600', color: t.accentText },
  });

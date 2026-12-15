/**
 * Modal de exportar a archivo: el nombre del `.mcm`. Sacado de
 * `SelectedSongsScreen`; la forma es la de los diálogos de la playlist
 * (`dialogStyles.ts`).
 */
import React, { useMemo } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import AppTextField from '@/components/ui/AppTextField';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useListVocab } from '@/hooks/useListVocab';
import { createDialogStyles } from '@/components/playlist/dialogStyles';
import spacing from '@/constants/spacing';

export interface ExportFileModalProps {
  visible: boolean;
  fileName: string;
  onChangeFileName: (name: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export default function ExportFileModal({
  visible,
  fileName,
  onChangeFileName,
  onClose,
  onConfirm,
}: ExportFileModalProps) {
  const isDark = useColorScheme() === 'dark';
  const styles = useMemo(() => createStyles(isDark), [isDark]);
  const v = useListVocab();
  const empty = !fileName.trim();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View style={styles.card}>
              <Text style={styles.title}>Guardar en un archivo</Text>
              <Text style={styles.description}>
                Un archivo .mcm con {v.theOne}, para mandarlo o guardarlo.
              </Text>
              <AppTextField
                value={fileName}
                onChangeText={onChangeFileName}
                placeholder="Nombre del archivo"
                autoFocus
                selectTextOnFocus
                style={styles.input}
                onSubmitEditing={() => {
                  if (!empty) onConfirm();
                }}
                returnKeyType="done"
                accessibilityLabel="Nombre del archivo"
              />
              <View style={styles.buttons}>
                <Pressable
                  onPress={onClose}
                  style={({ pressed }) => [
                    styles.btn,
                    styles.btnSecondary,
                    pressed && styles.btnPressed,
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={styles.btnSecondaryText}>Cancelar</Text>
                </Pressable>
                <Pressable
                  onPress={onConfirm}
                  disabled={empty}
                  style={({ pressed }) => [
                    styles.btn,
                    styles.btnPrimary,
                    empty && styles.btnDisabled,
                    pressed && styles.btnPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: empty }}
                >
                  <Text style={styles.btnPrimaryText}>Exportar</Text>
                </Pressable>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const createStyles = (isDark: boolean) => ({
  ...createDialogStyles(isDark),
  ...StyleSheet.create({
    input: { marginTop: spacing.md - 2 },
  }),
});

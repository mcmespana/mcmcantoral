/**
 * Diálogo con N opciones (1-3 acciones + cancelar). Lo usamos para:
 *   - "Este código ya existe → sobrescribir / cambiar / cancelar"
 *   - "Descargada → reemplazar tu lista / añadir / cancelar"
 *   - Confirmaciones genéricas.
 */
import React, { useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  TouchableWithoutFeedback,
} from 'react-native';
import { useColorScheme } from '@/hooks/useColorScheme';
import { createDialogStyles } from '@/components/playlist/dialogStyles';
import spacing from '@/constants/spacing';

export interface ConfirmChoiceAction {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
}

interface Props {
  visible: boolean;
  title: string;
  description?: string;
  actions: ConfirmChoiceAction[];
  onClose: () => void;
}

const ConfirmChoiceModal: React.FC<Props> = ({
  visible,
  title,
  description,
  actions,
  onClose,
}) => {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const styles = useMemo(() => createStyles(isDark), [isDark]);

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
              <Text style={styles.title}>{title}</Text>
              {description ? (
                <Text style={styles.description}>{description}</Text>
              ) : null}
              <View style={styles.actions}>
                {actions.map((a, i) => (
                  <Pressable
                    key={i}
                    style={({ pressed }) => [
                      styles.btn,
                      styles.btnStacked,
                      a.variant === 'primary' && styles.btnPrimary,
                      a.variant === 'danger' && styles.btnDanger,
                      (!a.variant || a.variant === 'secondary') &&
                        styles.btnSecondary,
                      pressed && styles.btnPressed,
                    ]}
                    onPress={a.onPress}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        styles.btnText,
                        a.variant === 'primary' && styles.btnPrimaryText,
                        a.variant === 'danger' && styles.btnDangerText,
                        (!a.variant || a.variant === 'secondary') &&
                          styles.btnSecondaryText,
                      ]}
                    >
                      {a.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const createStyles = (isDark: boolean) => {
  const d = createDialogStyles(isDark);
  return {
    ...d,
    ...StyleSheet.create({
      // Las opciones van una debajo de otra: son frases, no «Sí / No».
      actions: { gap: spacing.sm, marginTop: spacing.md + spacing.xs },
      btnText: {},
      btnStacked: { flex: 0 },
    }),
  };
};

export default ConfirmChoiceModal;

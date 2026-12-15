/**
 * Modal que pide una contraseña antes de una acción destructiva
 * (p.ej. sobrescribir una playlist en la nube que ya existe).
 * La validación es local: se compara con `expectedPassword` y, si
 * coincide, se llama a `onSuccess`.
 */
import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  TouchableWithoutFeedback,
  Platform,
} from 'react-native';
import AppTextField from '@/components/ui/AppTextField';
import { useColorScheme } from '@/hooks/useColorScheme';
import { h } from '@/utils/haptics';
import { createDialogStyles } from '@/components/playlist/dialogStyles';
import spacing from '@/constants/spacing';

interface Props {
  visible: boolean;
  title: string;
  description?: string;
  expectedPassword: string;
  /** Texto del botón de confirmar (p.ej. "Sobrescribir"). */
  confirmLabel?: string;
  onSuccess: () => void;
  onClose: () => void;
}

const PasswordPromptModal: React.FC<Props> = ({
  visible,
  title,
  description,
  expectedPassword,
  confirmLabel = 'Confirmar',
  onSuccess,
  onClose,
}) => {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);

  // Se limpia al ABRIR, ajustando el estado durante el render (el patrón que
  // documenta React para "cambiar estado cuando cambia una prop"): así el
  // modal nunca llega a pintar un render con la contraseña del intento anterior.
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setPassword('');
      setError(false);
    }
  }

  const handleConfirm = () => {
    if (password.trim().toLowerCase() === expectedPassword.toLowerCase()) {
      h.formSuccess();
      onSuccess();
    } else {
      h.tap();
      setError(true);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        {/* Android (edge-to-edge): el Modal no se redimensiona con el teclado,
            así que la tarjeta sube con el relleno del KeyboardAvoidingView. */}
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === 'web' ? undefined : 'padding'}
        >
          <TouchableWithoutFeedback>
            <View style={styles.card}>
              <Text style={styles.title}>{title}</Text>
              {description ? (
                <Text style={styles.description}>{description}</Text>
              ) : null}
              <AppTextField
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  setError(false);
                }}
                placeholder="Contraseña"
                error={error}
                style={styles.input}
                autoFocus
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                onSubmitEditing={handleConfirm}
                returnKeyType="done"
              />
              {error ? (
                <Text style={styles.errorText}>Contraseña incorrecta</Text>
              ) : null}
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
                  onPress={handleConfirm}
                  disabled={!password.trim()}
                  style={({ pressed }) => [
                    styles.btn,
                    styles.btnPrimary,
                    !password.trim() && styles.btnDisabled,
                    pressed && styles.btnPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !password.trim() }}
                >
                  <Text style={styles.btnPrimaryText}>{confirmLabel}</Text>
                </Pressable>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const createStyles = (isDark: boolean) => ({
  ...createDialogStyles(isDark),
  ...StyleSheet.create({ input: { marginTop: spacing.md - 2 } }),
});

export default PasswordPromptModal;

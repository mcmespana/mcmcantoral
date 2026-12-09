/**
 * Modal de exportar a archivo: el nombre del `.mcm`. Sacado de
 * `SelectedSongsScreen` (los estilos siguen siendo los de la pantalla).
 */
import React from 'react';
import {
  Modal,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import AppTextField from '@/components/ui/AppTextField';
import type { SelectedSongsStyles } from '@/components/playlist/selectedSongsStyles';

export interface ExportFileModalProps {
  visible: boolean;
  styles: SelectedSongsStyles;
  fileName: string;
  onChangeFileName: (name: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export default function ExportFileModal({
  visible,
  styles,
  fileName,
  onChangeFileName,
  onClose,
  onConfirm,
}: ExportFileModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.modalBackdrop}>
          <TouchableWithoutFeedback>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Exportar playlist</Text>
              <Text style={styles.modalDescription}>
                Elige un nombre para tu archivo
              </Text>
              <AppTextField
                value={fileName}
                onChangeText={onChangeFileName}
                placeholder="Playlist 7-ago"
                autoFocus
                selectTextOnFocus
                style={styles.modalInput}
                onSubmitEditing={() => {
                  if (fileName.trim()) onConfirm();
                }}
                returnKeyType="done"
              />
              <Text style={styles.modalNote}>
                Se exportará como archivo .mcm para compartirlo
              </Text>
              <View style={styles.modalButtons}>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.modalBtn, styles.modalBtnSecondary]}
                >
                  <Text style={styles.modalBtnSecondaryText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onConfirm}
                  disabled={!fileName.trim()}
                  style={[
                    styles.modalBtn,
                    styles.modalBtnPrimary,
                    !fileName.trim() && styles.modalBtnDisabled,
                  ]}
                >
                  <Text style={styles.modalBtnPrimaryText}>Exportar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

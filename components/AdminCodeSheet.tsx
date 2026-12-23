/**
 * «Vuelve a poner el código»: cuando a quien administra se le ha caducado el
 * permiso (el código del evento vale hasta el día siguiente), los botones de
 * siempre siguen a la vista y abren esta hoja en vez de desaparecer. Al
 * ponerlo bien, se sigue con lo que se iba a hacer.
 */
import React, { useMemo, useRef } from 'react';
import { StyleSheet, Text } from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import AdminCodeSettings from '@/components/AdminCodeSettings';
import { useTheme } from '@/hooks/useTheme';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';

export default function AdminCodeSheet({
  visible,
  onClose,
  onDone,
}: {
  visible: boolean;
  onClose: () => void;
  /** Ya es administrador (con la hoja cerrada). */
  onDone?: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const done = useRef(false);
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Vuelve a poner el código"
      onCloseComplete={() => {
        if (!done.current) return;
        done.current = false;
        onDone?.();
      }}
    >
      <Text style={styles.help}>
        El permiso para editar de este dispositivo ha caducado. El código del
        evento vale hasta el día siguiente; el de administrador, siempre.
      </Text>
      {visible ? (
        <AdminCodeSettings
          startOpen
          onDone={() => {
            done.current = true;
            onClose();
          }}
        />
      ) : null}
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
  });

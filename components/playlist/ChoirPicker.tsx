/**
 * Elegir mi coro (o crear uno), dentro de la hoja que lo necesita: Compartir
 * y Traer. Se elige una vez y se recuerda (`hooks/useMyChoir.ts`).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import AppTextField from '@/components/ui/AppTextField';
import SheetRow, { SheetError } from '@/components/sheet/SheetRow';
import { useMyChoir, type MyChoir } from '@/hooks/useMyChoir';
import { useWho } from '@/hooks/useListSync';
import { useTheme } from '@/hooks/useTheme';
import {
  createChoir,
  listChoirs,
  type Choir,
} from '@/services/choirDirectoryService';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import { withTimeout } from '@/utils/withTimeout';

/** Un nombre de coro con menos no dice nada. */
const MIN_NAME = 3;
const TIMEOUT_MS = 12_000;

export default function ChoirPicker({
  onPick,
}: {
  onPick: (choir: MyChoir) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const { choir: mine, setChoir } = useMyChoir();
  const who = useWho();
  const [choirs, setChoirs] = useState<Choir[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let gone = false;
    withTimeout(listChoirs(), TIMEOUT_MS)
      .then((list) => !gone && setChoirs(list))
      .catch((e) => {
        if (gone) return;
        logger.warn('[coro] lista', e);
        setChoirs([]);
        setError('No se ha podido cargar la lista. ¿Hay internet?');
      });
    return () => {
      gone = true;
    };
  }, []);

  const pick = (c: MyChoir) => {
    setChoir(c);
    onPick(c);
  };

  const create = async () => {
    if (busy || name.trim().length < MIN_NAME) return;
    setBusy(true);
    setError(null);
    try {
      const made = await withTimeout(createChoir(name.trim(), who), TIMEOUT_MS);
      h.success();
      pick({ id: made.id, name: made.name });
    } catch (e) {
      logger.warn('[coro] crear', e);
      h.error();
      setError(
        /timeout/i.test(String(e))
          ? 'No hay conexión. Prueba otra vez en un momento.'
          : ((e as Error)?.message ?? 'No se ha podido crear el coro'),
      );
    } finally {
      setBusy(false);
    }
  };

  if (creating) {
    return (
      <View style={styles.form}>
        <AppTextField
          value={name}
          onChangeText={setName}
          placeholder="Coro Consolación Castellón"
          autoFocus
          editable={!busy}
          returnKeyType="done"
          onSubmitEditing={() => void create()}
          accessibilityLabel="Nombre del coro"
        />
        <Text style={styles.help}>
          El nombre por el que lo conoce la gente: cualquiera podrá elegirlo.
        </Text>
        <SheetError>{error}</SheetError>
        <AppPrimaryButton
          label="Crear coro"
          onPress={() => void create()}
          loading={busy}
          disabled={name.trim().length < MIN_NAME}
        />
        <SheetRow
          icon="chevron-left"
          title="Volver a la lista"
          onPress={() => {
            setError(null);
            setCreating(false);
          }}
        />
      </View>
    );
  }

  return (
    <View>
      {choirs === null ? (
        <ActivityIndicator style={styles.loading} color={t.accentText} />
      ) : (
        choirs.map((c) => (
          <SheetRow
            key={c.id}
            icon="groups"
            title={c.name}
            selected={mine?.id === c.id}
            onPress={() => pick({ id: c.id, name: c.name })}
          />
        ))
      )}
      <SheetError>{error}</SheetError>
      <SheetRow
        icon="add"
        title="Crear un coro nuevo"
        onPress={() => {
          setError(null);
          setCreating(true);
        }}
      />
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    form: { gap: spacing.sm },
    help: { ...typography.caption, color: t.textSecondary },
    loading: { marginVertical: spacing.lg },
  });

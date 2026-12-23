/**
 * Los trozos de la hoja «Compartir» (`ShareSheet.tsx`): el coro, el evento y
 * los pasos que preguntan algo. Solo pintan; lo que hacen lo decide la hoja.
 */
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import AppTextField from '@/components/ui/AppTextField';
import SheetRow, { SheetLabel } from '@/components/sheet/SheetRow';
import StatusText from '@/components/repertorio/StatusText';
import { useListSyncStatus } from '@/hooks/useListSync';
import type { useEventPlace } from '@/hooks/useEventPlace';
import type { MyChoir } from '@/hooks/useMyChoir';
import { useTheme } from '@/hooks/useTheme';
import { cloudState, type Repertorio } from '@/services/repertorios';
import { cloudStatus } from '@/utils/listStatus';
import { CODE_LENGTH, isValidCode } from '@/utils/playlistCodes';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

/**
 * La contraseña de siempre para cambiar lo que ha subido otra persona. No
 * protege nada serio: evita pisarlo sin querer.
 */
const SHARED_PASSWORD = 'coco';

export function ChoirSection({
  rep,
  choir,
  empty,
  busy,
  onUpload,
  onRetry,
  onKeepMine,
  onTakeTheirs,
  onPushChanges,
  onChooseChoir,
}: {
  rep: Repertorio;
  choir: MyChoir | null;
  empty: boolean;
  busy: string | null;
  onUpload: (choir: MyChoir) => void;
  onRetry: () => void;
  onKeepMine: () => void;
  onTakeTheirs: () => void;
  onPushChanges: () => void;
  onChooseChoir: () => void;
}) {
  const { cloud: phase } = useListSyncStatus(rep.id);
  const { link } = rep;
  const uploading = busy === 'upload' || phase === 'busy';
  const where = link?.choirName ?? (link ? `el código ${link.code}` : '');
  const conflict = phase === 'conflict';
  const theirsChanged = !!link && !link.owned && cloudState(rep) !== 'synced';
  // Subida con una versión de antes y cambiada: la primera vez, a mano.
  const mineChanged = !!link?.owned && cloudState(rep) === 'manual';

  return (
    <View>
      <SheetLabel>Coro</SheetLabel>
      {link ? <StatusText line={cloudStatus(rep, phase)} /> : null}
      {link && conflict ? (
        <>
          <SheetRow
            icon="cloud-download"
            title="Traer la suya"
            help="Se pierde lo que has cambiado tú"
            disabled={!!busy}
            onPress={onTakeTheirs}
          />
          <SheetRow
            icon="cloud-upload"
            title="Dejar la mía"
            help={`Sustituye a la que hay en ${where}`}
            disabled={!!busy}
            onPress={link.owned ? onKeepMine : onPushChanges}
          />
        </>
      ) : null}
      {link?.owned && (phase === 'offline' || phase === 'error') ? (
        <SheetRow
          icon="refresh"
          title="Probar otra vez"
          busy={uploading}
          onPress={onRetry}
        />
      ) : null}
      {mineChanged && !conflict && !empty ? (
        <SheetRow
          icon="cloud-upload"
          title="Subir los cambios"
          help="Luego, los siguientes suben solos"
          strong
          busy={uploading}
          disabled={!!busy}
          onPress={onRetry}
        />
      ) : null}
      {theirsChanged && !conflict && !empty ? (
        <SheetRow
          icon="cloud-upload"
          title={`Cambiar la de ${where}`}
          help="Con tus cambios. Pide la contraseña del coro"
          more
          disabled={!!busy}
          onPress={onPushChanges}
        />
      ) : null}
      {/* Subirla: la primera vez, a mi coro si solo tiene código, o aparte. */}
      {!link || !link.choirId || (theirsChanged && !conflict) ? (
        choir ? (
          <SheetRow
            icon={link && !link.owned ? 'library-add' : 'cloud-upload'}
            title={
              link && !link.owned
                ? `Subirla como otra a ${choir.name}`
                : `Subir a ${choir.name}`
            }
            help={
              empty
                ? 'Añade antes alguna canción'
                : link
                  ? undefined
                  : 'La ve todo el coro. Luego, tus cambios suben solos'
            }
            strong={!link}
            busy={uploading}
            disabled={empty || !!busy}
            onPress={() => onUpload(choir)}
          />
        ) : (
          <SheetRow
            icon="cloud-upload"
            title="Subir a mi coro"
            help={
              empty
                ? 'Añade antes alguna canción'
                : 'Elige cuál, una sola vez. Luego, tus cambios suben solos'
            }
            strong
            more
            busy={uploading}
            disabled={empty || !!busy}
            onPress={onChooseChoir}
          />
        )
      ) : null}
      {choir && !link ? (
        <SheetRow
          icon="groups"
          title="A otro coro"
          more
          disabled={empty || !!busy}
          onPress={onChooseChoir}
        />
      ) : null}
    </View>
  );
}

export function EventSection({
  place,
  busy,
  canManage,
  onPut,
  onRemove,
}: {
  place: ReturnType<typeof useEventPlace>;
  busy: string | null;
  /** Administra (o administraba: se le pide el código). */
  canManage: boolean;
  onPut: () => void;
  onRemove: () => void;
}) {
  if (!place.inEvent && !(place.offered && canManage)) return null;
  return (
    <View>
      <SheetLabel>Evento</SheetLabel>
      {place.status ? <StatusText line={place.status} /> : null}
      {place.inEvent ? (
        canManage ? (
          <SheetRow
            icon="event-busy"
            title="Quitar del evento"
            help="Tu playlist se queda como está"
            destructive
            busy={busy === 'event'}
            onPress={onRemove}
          />
        ) : null
      ) : (
        <SheetRow
          icon="event-available"
          title={`Poner en ${place.name}`}
          help="Sale a todo el mundo. Luego, tus cambios se publican solos"
          busy={busy === 'event' || place.publishing}
          disabled={!!busy}
          onPress={onPut}
        />
      )}
    </View>
  );
}

/** En el coro ya hay una con ese nombre. */
export function TakenStep({
  name,
  choir,
  busy,
  onReplace,
  onApart,
  onBack,
}: {
  name: string;
  choir: string;
  busy: boolean;
  onReplace: () => void;
  onApart: () => void;
  onBack: () => void;
}) {
  return (
    <View>
      <Help>
        En {choir} ya hay una que se llama «{name}».
      </Help>
      <SheetRow
        icon="published-with-changes"
        title="Cambiarla por esta"
        help="El coro verá esta, con el mismo código"
        strong
        disabled={busy}
        onPress={onReplace}
      />
      <SheetRow
        icon="library-add"
        title="Subirla como otra"
        help="Se quedan las dos"
        disabled={busy}
        onPress={onApart}
      />
      <Back onPress={onBack} disabled={busy} />
    </View>
  );
}

export function PasswordStep({
  where,
  busy,
  onOk,
  onBack,
}: {
  where: string;
  busy: boolean;
  onOk: () => void;
  onBack: () => void;
}) {
  const [text, setText] = useState('');
  const [wrong, setWrong] = useState(false);
  const check = () => {
    if (text.trim().toLowerCase() === SHARED_PASSWORD) return onOk();
    h.error();
    setWrong(true);
  };
  return (
    <View style={styles.form}>
      <Help>
        La que hay en {where} la subió otra persona. Con la contraseña del coro
        se cambia por la tuya.
      </Help>
      <AppTextField
        value={text}
        onChangeText={(x) => {
          setWrong(false);
          setText(x);
        }}
        placeholder="Contraseña del coro"
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={check}
        accessibilityLabel="Contraseña del coro"
      />
      {wrong ? <Help bad>Esa no es.</Help> : null}
      <AppPrimaryButton
        label="Cambiar la del coro"
        onPress={check}
        loading={busy}
        disabled={!text.trim()}
      />
      <Back onPress={onBack} disabled={busy} />
    </View>
  );
}

export function CodeStep({
  code,
  busy,
  onSave,
  onBack,
}: {
  code: string;
  busy: boolean;
  onSave: (code: string) => void;
  onBack: () => void;
}) {
  const [text, setText] = useState('');
  const ok = isValidCode(text) && text !== code;
  return (
    <View style={styles.form}>
      <Help>Ahora es {code}. El de antes deja de valer.</Help>
      <AppTextField
        value={text}
        onChangeText={(x) =>
          setText(x.replace(/\D/g, '').slice(0, CODE_LENGTH))
        }
        placeholder="4 cifras"
        autoFocus
        keyboardType="number-pad"
        returnKeyType="done"
        onSubmitEditing={() => ok && onSave(text)}
        accessibilityLabel="Código nuevo, 4 cifras"
      />
      <AppPrimaryButton
        label="Cambiar"
        onPress={() => onSave(text)}
        loading={busy}
        disabled={!ok}
      />
      <Back onPress={onBack} disabled={busy} />
    </View>
  );
}

function Back({
  onPress,
  disabled,
}: {
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <SheetRow
      icon="chevron-left"
      title="Volver"
      disabled={disabled}
      onPress={onPress}
    />
  );
}

function Help({ children, bad }: { children: React.ReactNode; bad?: boolean }) {
  const t = useTheme();
  return (
    <Text style={[styles.help, { color: bad ? t.danger : t.textSecondary }]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.sm },
  help: { ...typography.subhead, marginBottom: spacing.sm },
});

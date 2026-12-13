/**
 * Hojas de equipos y tareas (`10` §4).
 *
 * - `TeamSheet`: nombre, funciones (se heredan al duplicar) y personas (se
 *   cambian cada vez; al escribir dos letras salen las de otros montajes).
 * - `TaskSheet`: qué hay que hacer, de qué equipo, en qué fase, con quién y
 *   una nota.
 */
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import FilterChip from '@/components/ui/FilterChip';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  fold,
  peopleSuggestions,
  type Task,
  type Team,
  type WorkPhase,
} from '@/services/montaje';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';
import SheetScrollView from '@/components/sheet/sheetScroll';

export interface TeamDraft {
  id?: string;
  name: string;
  functions?: string;
  people: string[];
  order?: number;
}

export function TeamSheet({
  visible,
  onClose,
  team,
  pool,
  onSave,
  onDelete,
}: {
  visible: boolean;
  onClose: () => void;
  /** `null`: equipo nuevo. */
  team: Team | null;
  /** Personas de otros montajes, para autocompletar. */
  pool: string[];
  onSave: (t: TeamDraft) => void;
  onDelete: () => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const { height } = useWindowDimensions();
  const [name, setName] = useState('');
  const [functions, setFunctions] = useState('');
  const [people, setPeople] = useState<string[]>([]);
  const [query, setQuery] = useState('');

  // Se rellena al ABRIR, ajustando el estado durante el render (patrón
  // de React para «cambiar estado cuando cambia una prop»).
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setName(team?.name ?? '');
      setFunctions(team?.functions ?? '');
      setPeople(team?.people ?? []);
      setQuery('');
    }
  }

  const suggestions = peopleSuggestions(pool, query, people);
  const addPerson = (p: string) => {
    const v = p.trim().replace(/\s+/g, ' ');
    if (!v) return;
    if (people.some((x) => fold(x) === fold(v))) {
      setQuery('');
      return;
    }
    h.add();
    setPeople((list) => [...list, v]);
    setQuery('');
  };
  // Lo escrito sin pulsar Intro también cuenta al guardar.
  const finalPeople = () => {
    const v = query.trim();
    return v && !people.some((x) => fold(x) === fold(v))
      ? [...people, v]
      : people;
  };
  const canSave = !!name.trim();

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={team ? 'Equipo' : 'Nuevo equipo'}
    >
      <SheetScrollView
        style={{ maxHeight: height * 0.75 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <Text style={styles.label}>Nombre</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Escenario, FOH, Luces…"
          placeholderTextColor={t.textMuted}
          style={styles.input}
          maxLength={60}
          autoCapitalize="sentences"
          accessibilityLabel="Nombre del equipo"
        />
        <Text style={styles.label}>Qué hace</Text>
        <TextInput
          value={functions}
          onChangeText={setFunctions}
          placeholder="Monta la tarima, los atriles y los micros de coro"
          placeholderTextColor={t.textMuted}
          style={[styles.input, styles.multiline]}
          multiline
          maxLength={400}
          accessibilityLabel="Funciones del equipo"
        />
        <Text style={styles.help}>Se queda al duplicar el montaje.</Text>

        <Text style={styles.label}>
          Personas{people.length ? ` (${people.length})` : ''}
        </Text>
        {people.length ? (
          <View style={styles.people}>
            {people.map((p) => (
              <Pressable
                key={p}
                onPress={() => {
                  h.remove();
                  setPeople((list) => list.filter((x) => x !== p));
                }}
                style={({ pressed }) => [
                  styles.person,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Quitar a ${p}`}
              >
                <Text style={styles.personText}>{p}</Text>
                <MaterialIcons name="close" size={16} color={t.textSecondary} />
              </Pressable>
            ))}
          </View>
        ) : null}
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => addPerson(query)}
          placeholder="Escribe un nombre y pulsa Intro"
          placeholderTextColor={t.textMuted}
          style={styles.input}
          returnKeyType="done"
          blurOnSubmit={false}
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={60}
          accessibilityLabel="Añadir persona"
        />
        {suggestions.length ? (
          <View style={styles.suggestions}>
            {suggestions.map((s) => (
              <FilterChip
                key={s}
                label={s}
                onPress={() => addPerson(s)}
                onCard
                accessibilityLabel={`Añadir a ${s}`}
              />
            ))}
          </View>
        ) : null}
        <Text style={styles.help}>
          Cambian cada vez. Si estás en un equipo, al entrar lo verás primero
          (el nombre lo eliges en «¿Quién eres?»).
        </Text>

        <AppPrimaryButton
          label="Guardar"
          icon="check"
          disabled={!canSave}
          color={t.accent}
          textColor={t.onAccent}
          style={styles.button}
          onPress={() => {
            if (!canSave) return;
            onSave({
              id: team?.id,
              order: team?.order,
              name: name.trim(),
              functions: functions.trim() || undefined,
              people: finalPeople(),
            });
          }}
        />
        {team ? (
          <Pressable
            onPress={() =>
              void confirmAsync({
                title: `¿Borrar el equipo «${team.name}»?`,
                message: 'Se borran también sus tareas.',
                confirmLabel: 'Borrar',
                destructive: true,
              }).then((ok) => ok && onDelete())
            }
            style={({ pressed }) => [styles.delete, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <MaterialIcons name="delete-outline" size={22} color={t.danger} />
            <Text style={styles.deleteText}>Borrar el equipo</Text>
          </Pressable>
        ) : null}
      </SheetScrollView>
    </BottomSheet>
  );
}

export interface TaskDraft {
  id?: string;
  team: string;
  phase: WorkPhase;
  text: string;
  with?: string;
  note?: string;
  order?: number;
}

export function TaskSheet({
  visible,
  onClose,
  task,
  defaults,
  teams,
  done,
  onSave,
  onDelete,
  onToggleDone,
}: {
  visible: boolean;
  onClose: () => void;
  /** `null`: tarea nueva con `defaults`. */
  task: Task | null;
  defaults: { team: string; phase: WorkPhase };
  teams: Team[];
  done: boolean;
  onSave: (d: TaskDraft) => void;
  onDelete: () => void;
  onToggleDone: (done: boolean) => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const { height } = useWindowDimensions();
  const [text, setText] = useState('');
  const [team, setTeam] = useState('');
  const [phase, setPhase] = useState<WorkPhase>('montaje');
  const [withTeam, setWithTeam] = useState<string | undefined>();
  const [note, setNote] = useState('');

  // Se rellena al ABRIR, ajustando el estado durante el render (patrón
  // de React para «cambiar estado cuando cambia una prop»).
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setText(task?.text ?? '');
      setTeam(task?.team ?? defaults.team);
      setPhase(task?.phase ?? defaults.phase);
      setWithTeam(task?.with);
      setNote(task?.note ?? '');
    }
  }

  const canSave = !!text.trim() && !!team;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={task ? 'Tarea' : 'Nueva tarea'}
    >
      <SheetScrollView
        style={{ maxHeight: height * 0.75 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        {task ? (
          <Pressable
            onPress={() => {
              if (done) h.tap();
              else h.success();
              onToggleDone(!done);
            }}
            style={({ pressed }) => [
              styles.doneRow,
              done && styles.doneRowOn,
              pressed && styles.pressed,
            ]}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done }}
          >
            <MaterialIcons
              name={done ? 'check-circle' : 'radio-button-unchecked'}
              size={28}
              color={done ? t.accentText : t.textSecondary}
            />
            <Text style={styles.doneText}>
              {done
                ? 'Hecha · toca para dejarla pendiente'
                : 'Marcar como hecha'}
            </Text>
          </Pressable>
        ) : null}

        <Text style={styles.label}>Qué hay que hacer</Text>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Montar la tarima"
          placeholderTextColor={t.textMuted}
          style={[styles.input, styles.multiline]}
          multiline
          maxLength={200}
          autoFocus={!task}
          accessibilityLabel="Tarea"
        />

        <Text style={styles.label}>Cuándo</Text>
        <View style={styles.chips}>
          <FilterChip
            label="Montaje"
            selected={phase === 'montaje'}
            onPress={() => setPhase('montaje')}
            onCard
          />
          <FilterChip
            label="Desmontaje"
            selected={phase === 'desmontaje'}
            onPress={() => setPhase('desmontaje')}
            onCard
          />
        </View>

        <Text style={styles.label}>Equipo</Text>
        <View style={styles.chips}>
          {teams.map((tm) => (
            <FilterChip
              key={tm.id}
              label={tm.name}
              selected={team === tm.id}
              onPress={() => {
                setTeam(tm.id);
                if (withTeam === tm.id) setWithTeam(undefined);
              }}
              onCard
            />
          ))}
        </View>

        {teams.length > 1 ? (
          <>
            <Text style={styles.label}>Con otro equipo</Text>
            <View style={styles.chips}>
              <FilterChip
                label="Ninguno"
                selected={!withTeam}
                onPress={() => setWithTeam(undefined)}
                onCard
              />
              {teams
                .filter((tm) => tm.id !== team)
                .map((tm) => (
                  <FilterChip
                    key={tm.id}
                    label={tm.name}
                    selected={withTeam === tm.id}
                    onPress={() => setWithTeam(tm.id)}
                    onCard
                  />
                ))}
            </View>
          </>
        ) : null}

        <Text style={styles.label}>Nota</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="El cuadro está detrás del altar"
          placeholderTextColor={t.textMuted}
          style={styles.input}
          maxLength={200}
          accessibilityLabel="Nota de la tarea"
        />

        <AppPrimaryButton
          label={task ? 'Guardar' : 'Añadir tarea'}
          icon={task ? 'check' : 'add'}
          disabled={!canSave}
          color={t.accent}
          textColor={t.onAccent}
          style={styles.button}
          onPress={() => {
            if (!canSave) return;
            onSave({
              id: task?.id,
              order: task?.order,
              text: text.trim(),
              team,
              phase,
              with: withTeam,
              note: note.trim() || undefined,
            });
          }}
        />
        {task ? (
          <Pressable
            onPress={() => {
              h.remove();
              onDelete();
            }}
            style={({ pressed }) => [styles.delete, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <MaterialIcons name="delete-outline" size={22} color={t.danger} />
            <Text style={styles.deleteText}>Borrar la tarea</Text>
          </Pressable>
        ) : null}
      </SheetScrollView>
    </BottomSheet>
  );
}

/**
 * «¿Quién eres?»: eliges tu nombre entre las personas que ya se conocen (las
 * de los equipos de siempre) o escribes uno nuevo. Se recuerda en el
 * dispositivo y de ahí salen «tu equipo» y las iniciales de lo que marcas.
 */
export function WhoSheet({
  visible,
  onClose,
  me,
  people,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  /** Quién eres ahora (vacío: nadie). */
  me: string;
  /** Las personas conocidas. */
  people: string[];
  onPick: (name: string) => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const { height } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) setQuery('');
  }
  const typed = query.trim().replace(/\s+/g, ' ');
  const shown =
    typed.length >= 1 ? peopleSuggestions(people, typed, [], 12) : people;

  const pick = (name: string) => {
    h.success();
    onPick(name);
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="¿Quién eres?">
      <SheetScrollView
        style={{ maxHeight: height * 0.75 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <Text style={styles.help}>
          Con tu nombre ves tu equipo primero y las cosas que marcas llevan tus
          iniciales. Se recuerda en este móvil.
        </Text>
        <Text style={styles.label}>Tu nombre</Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => typed && pick(typed)}
          placeholder={me || 'Escribe tu nombre'}
          placeholderTextColor={t.textMuted}
          style={styles.input}
          returnKeyType="done"
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={60}
          accessibilityLabel="Tu nombre"
        />
        {typed && !people.some((p) => fold(p) === fold(typed)) ? (
          <AppPrimaryButton
            label={`Soy ${typed}`}
            icon="check"
            color={t.accent}
            textColor={t.onAccent}
            style={styles.button}
            onPress={() => pick(typed)}
          />
        ) : null}
        {shown.length ? (
          <>
            <Text style={styles.label}>Gente de los equipos</Text>
            <View style={styles.chips}>
              {shown.map((p) => (
                <FilterChip
                  key={p}
                  label={p}
                  selected={fold(p) === fold(me)}
                  onPress={() => pick(p)}
                  onCard
                  accessibilityLabel={`Soy ${p}`}
                />
              ))}
            </View>
          </>
        ) : null}
        {me ? (
          <Pressable
            onPress={() => pick('')}
            style={({ pressed }) => [styles.delete, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <MaterialIcons
              name="person-off"
              size={22}
              color={t.textSecondary}
            />
            <Text style={[styles.deleteText, { color: t.textSecondary }]}>
              Quitar mi nombre
            </Text>
          </Pressable>
        ) : null}
      </SheetScrollView>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: { paddingBottom: spacing.md },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginBottom: spacing.xs,
      marginTop: spacing.md,
    },
    help: { ...typography.caption, color: t.textMuted, marginTop: spacing.xs },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
    },
    multiline: {
      paddingTop: spacing.md,
      paddingBottom: spacing.md,
      textAlignVertical: 'top',
      minHeight: 80,
    },
    people: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    person: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
    },
    personText: { ...typography.subhead, color: t.text, fontWeight: '600' },
    suggestions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    doneRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.md,
      borderRadius: radii.md,
      backgroundColor: t.cardRaised,
    },
    doneRowOn: { backgroundColor: t.accentSoft },
    doneText: { ...typography.button, color: t.text, flex: 1 },
    button: { marginTop: spacing.lg, minHeight: TouchTarget.live },
    delete: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      marginTop: spacing.sm,
    },
    deleteText: { ...typography.button, color: t.danger },
    pressed: { opacity: 0.6 },
  });

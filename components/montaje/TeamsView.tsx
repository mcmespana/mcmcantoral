/**
 * Equipos y tareas (`10` §4): si estás en un equipo (por tu nombre del coro),
 * lo tuyo arriba y abierto; los demás, plegados con su barra. Cada tarea con
 * su check grande, quién la hizo y con qué equipo va.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import SegmentedControl from '@/components/ui/SegmentedControl';
import EmptyState from '@/components/ui/EmptyState';
import { MaterialIcons } from '@/components/ui/icons';
import {
  AddLine,
  ByBadge,
  CheckButton,
  ProgressBar,
} from '@/components/montaje/parts';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  initials,
  isMe,
  myTeams,
  teamStats,
  teamTasks,
  type Montaje,
  type Task,
  type Team,
  type WorkPhase,
} from '@/services/montaje';
import type { useMontaje } from '@/hooks/useMontajes';
import { h } from '@/utils/haptics';

type Actions = ReturnType<typeof useMontaje>['actions'];

export default function TeamsView({
  montaje,
  actions,
  phase,
  onPhase,
  myName,
  onWho,
  onEditTeam,
  onEditTask,
  bottomSpace,
  focusTeam,
  header,
}: {
  montaje: Montaje;
  actions: Actions;
  phase: WorkPhase;
  onPhase: (p: WorkPhase) => void;
  myName?: string;
  /** Cambiar quién eres («Soy…»). */
  onWho: () => void;
  /** `null`: equipo nuevo. */
  onEditTeam: (team: Team | null) => void;
  onEditTask: (task: Task | null, teamId?: string) => void;
  bottomSpace: number;
  /** Abrir ya este equipo (desde el panel). */
  focusTeam?: string | null;
  header?: React.ReactNode;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const mine = useMemo(() => myTeams(montaje, myName), [montaje, myName]);
  const mineIds = new Set(mine.map((x) => x.id));
  const others = montaje.teams.filter((x) => !mineIds.has(x.id));
  // Abiertos de serie: los tuyos y el que se pida (o todos si no estás en
  // ninguno). `toggled` guarda lo que se ha tocado a mano; así un equipo
  // recién creado sale abierto.
  const [toggled, setToggled] = useState<Set<string>>(new Set());
  const openByDefault = (id: string) =>
    !mine.length || mineIds.has(id) || id === focusTeam;
  const isOpenTeam = (id: string) => openByDefault(id) !== toggled.has(id);
  const toggle = (id: string) =>
    setToggled((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const teamName = (id?: string) =>
    montaje.teams.find((x) => x.id === id)?.name;

  const card = (team: Team) => {
    const tasks = teamTasks(montaje, team.id, phase);
    const st = teamStats(montaje, team.id, phase);
    const isOpen = isOpenTeam(team.id);
    const isMine = mineIds.has(team.id);
    return (
      <View key={team.id} style={[styles.card, isMine && styles.cardMine]}>
        <View style={styles.cardHead}>
          <Pressable
            onPress={() => {
              h.select();
              toggle(team.id);
            }}
            style={styles.cardTitleHit}
            accessibilityRole="button"
            accessibilityState={{ expanded: isOpen }}
            accessibilityLabel={`${team.name}: ${st.done} de ${st.total} tareas`}
          >
            <MaterialIcons
              name={isOpen ? 'expand-more' : 'chevron-right'}
              size={24}
              color={t.textSecondary}
            />
            <Text style={styles.cardTitle} numberOfLines={1}>
              {team.name}
            </Text>
            {isMine ? (
              <View style={styles.mineBadge}>
                <Text style={styles.mineBadgeText}>Tú</Text>
              </View>
            ) : null}
            {st.total ? (
              <Text style={styles.cardCount}>
                {st.done}/{st.total}
              </Text>
            ) : null}
          </Pressable>
          <Pressable
            onPress={() => {
              h.tap();
              onEditTeam(team);
            }}
            style={styles.iconHit}
            accessibilityRole="button"
            accessibilityLabel={`Editar el equipo ${team.name}`}
          >
            <MaterialIcons name="edit" size={22} color={t.textSecondary} />
          </Pressable>
        </View>
        {st.total ? (
          <ProgressBar
            pct={st.pct}
            tone={st.pct >= 1 ? 'success' : 'accent'}
            style={styles.bar}
          />
        ) : null}
        {isOpen ? (
          <>
            {team.functions ? (
              <Text style={styles.functions}>{team.functions}</Text>
            ) : null}
            {team.people.length ? (
              <View style={styles.people}>
                {team.people.map((p) => {
                  const me = isMe(p, myName);
                  return (
                    <View
                      key={p}
                      style={[styles.person, me && styles.personMe]}
                      accessibilityLabel={me ? `${p} (tú)` : p}
                    >
                      <Text
                        style={[styles.personText, me && styles.personTextMe]}
                      >
                        {p}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : (
              <Text style={styles.peopleEmpty}>Sin personas todavía</Text>
            )}
            <View style={styles.tasks}>
              {tasks.map((task, i) => {
                const mark = montaje.taskMarks[task.id];
                const withName = teamName(task.with);
                const sub = [withName ? `con ${withName}` : '', task.note ?? '']
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <Pressable
                    key={task.id}
                    onPress={() => onEditTask(task)}
                    style={({ pressed }) => [
                      styles.task,
                      i > 0 && styles.taskSep,
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${task.text}${sub ? `, ${sub}` : ''}`}
                    accessibilityHint="Toca para editarla"
                  >
                    <View style={styles.taskBody}>
                      <Text style={[styles.taskText, mark && styles.taskDone]}>
                        {task.text}
                      </Text>
                      {sub || mark?.by ? (
                        <View style={styles.subRow}>
                          {withName ? (
                            <MaterialIcons
                              name="handshake"
                              size={15}
                              color={t.textSecondary}
                            />
                          ) : null}
                          {sub ? (
                            <Text style={styles.sub} numberOfLines={2}>
                              {sub}
                            </Text>
                          ) : null}
                          <ByBadge by={mark?.by} />
                        </View>
                      ) : null}
                    </View>
                    <CheckButton
                      state={mark ? 'ok' : 'pending'}
                      label={task.text}
                      onPress={() => actions.setTaskDone(task.id, !mark)}
                    />
                  </Pressable>
                );
              })}
            </View>
            <AddLine
              label={tasks.length ? 'Añadir otra tarea' : 'Añadir una tarea'}
              placeholder={`Qué tiene que hacer ${team.name}`}
              onSubmit={(text) =>
                actions.saveTask({ team: team.id, phase, text })
              }
            />
          </>
        ) : null}
      </View>
    );
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
    >
      {header}
      <SegmentedControl<WorkPhase>
        options={[
          { value: 'montaje', label: 'Montaje' },
          { value: 'desmontaje', label: 'Desmontaje' },
        ]}
        value={phase}
        onChange={onPhase}
        accentColor={t.accent}
        accessibilityLabel="Fase del montaje (para todo el equipo)"
        style={styles.phase}
      />

      <Pressable
        onPress={() => {
          h.select();
          onWho();
        }}
        style={({ pressed }) => [styles.who, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={
          myName?.trim()
            ? `Eres ${myName.trim()}. Cambiar quién eres`
            : 'Dime quién eres para ver tu equipo primero'
        }
      >
        <View style={[styles.avatar, !myName?.trim() && styles.avatarEmpty]}>
          {myName?.trim() ? (
            <Text style={styles.avatarText}>{initials(myName)}</Text>
          ) : (
            <MaterialIcons name="person" size={22} color={t.textMuted} />
          )}
        </View>
        <View style={styles.whoBody}>
          <Text style={styles.whoTitle} numberOfLines={1}>
            {myName?.trim() ? `Eres ${myName.trim()}` : '¿Quién eres?'}
          </Text>
          <Text style={styles.whoSub} numberOfLines={2}>
            {myName?.trim()
              ? mine.length
                ? `Estás en ${mine.map((x) => x.name).join(', ')}`
                : 'No estás en ningún equipo de este montaje'
              : 'Dime tu nombre y verás tu equipo primero'}
          </Text>
        </View>
        <Text style={styles.whoAction}>
          {myName?.trim() ? 'Cambiar' : 'Elegir'}
        </Text>
      </Pressable>

      {montaje.teams.length === 0 ? (
        <EmptyState
          icon="groups"
          title="Aún no hay equipos"
          subtitle="Un equipo es un grupo de personas con una función: Escenario, FOH, Luces… Cada uno con sus tareas de montaje y desmontaje."
          actionLabel="Crear el primero"
          onAction={() => onEditTeam(null)}
          accentColor={t.accentText}
        />
      ) : (
        <>
          {mine.length ? (
            <>
              <Text style={styles.section}>
                {mine.length === 1 ? 'Tu equipo' : 'Tus equipos'}
              </Text>
              {mine.map(card)}
              {others.length ? (
                <Text style={styles.section}>Los demás</Text>
              ) : null}
            </>
          ) : null}
          {others.map(card)}
          <Pressable
            onPress={() => onEditTeam(null)}
            style={({ pressed }) => [styles.newTeam, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <MaterialIcons name="group-add" size={22} color={t.accentText} />
            <Text style={styles.newTeamText}>Nuevo equipo</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: {
      padding: spacing.md,
      gap: spacing.sm,
      width: '100%',
      maxWidth: 760,
      alignSelf: 'center',
    },
    phase: { marginBottom: spacing.xs },
    section: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.md,
    },
    who: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
      padding: spacing.md,
      borderRadius: radii.lg,
      backgroundColor: t.card,
    },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: radii.pillFull,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.accent,
    },
    avatarEmpty: { backgroundColor: t.cardRaised },
    avatarText: { ...typography.button, color: t.onAccent, fontWeight: '700' },
    whoBody: { flex: 1, gap: 2 },
    whoTitle: { ...typography.h3, color: t.text },
    whoSub: { ...typography.caption, color: t.textSecondary },
    whoAction: { ...typography.button, color: t.accentText },
    cardMine: { backgroundColor: t.accentSoft },
    mineBadge: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radii.pillFull,
      backgroundColor: t.accent,
    },
    mineBadgeText: {
      ...typography.caption,
      color: t.onAccent,
      fontWeight: '700',
    },
    person: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
    },
    personMe: { backgroundColor: t.accent },
    personText: { ...typography.caption, color: t.text, fontWeight: '600' },
    personTextMe: { color: t.onAccent, fontWeight: '700' },
    peopleEmpty: {
      ...typography.caption,
      color: t.textMuted,
      marginBottom: spacing.xs,
    },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
    },
    cardHead: { flexDirection: 'row', alignItems: 'center' },
    cardTitleHit: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      minHeight: TouchTarget.live,
      marginLeft: -spacing.xs,
    },
    cardTitle: { ...typography.h3, color: t.text, flexShrink: 1 },
    cardCount: {
      ...typography.subhead,
      color: t.textSecondary,
      fontWeight: '600',
      marginLeft: 'auto',
      fontVariant: ['tabular-nums'],
    },
    iconHit: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -spacing.sm,
    },
    bar: { marginBottom: spacing.sm },
    functions: {
      ...typography.subhead,
      color: t.textSecondary,
      marginBottom: spacing.xs,
    },
    people: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginBottom: spacing.sm,
    },
    tasks: { marginTop: spacing.xs },
    task: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: 64,
      paddingVertical: spacing.xs,
    },
    taskSep: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    taskBody: { flex: 1, gap: 2 },
    taskText: { ...typography.title, color: t.text },
    taskDone: { color: t.textMuted, fontWeight: '500' },
    subRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    sub: { ...typography.caption, color: t.textSecondary, flexShrink: 1 },
    newTeam: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.md,
      borderRadius: radii.md,
      backgroundColor: t.card,
      marginTop: spacing.sm,
    },
    newTeamText: { ...typography.button, color: t.accentText },
    pressed: { opacity: 0.7 },
  });

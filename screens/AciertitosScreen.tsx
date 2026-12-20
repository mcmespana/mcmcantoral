/**
 * Equipo técnico · Aciertitos: lo que salió BIEN cada año
 * (`services/aciertitos`), el hermano contento de los fallitos. Una pantalla
 * a propósito un poco cutre y sin sentido: caritas, emojis que flotan, una
 * carita grande que hace gracias al tocarla, pegatinas que se balancean… y,
 * al apuntar uno, una fiesta (lluvia de emojis, estallido, arcoíris,
 * temblor y redoble de háptica). Casi todo se cuenta con dibujos, no con texto.
 *
 * - Tocar la pegatina: una gracia al azar y una lluvia chica.
 * - Tocar el texto: corregirlo, pasarlo al año siguiente o borrarlo.
 * - «＋ Apuntar un aciertito» arriba (como en fallitos: al final lo tapa el
 *   teclado); se queda abierto para otro.
 */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  BounceIn,
  FlipInEasyX,
  LightSpeedInRight,
  ReduceMotion,
  RotateInDownLeft,
  SlideInLeft,
  StretchInX,
  ZoomIn,
  type BaseAnimationBuilder,
} from 'react-native-reanimated';
import TechGate from '@/components/montaje/KeyPrompt';
import { AddLine, ByBadge } from '@/components/montaje/parts';
import FilterChip from '@/components/ui/FilterChip';
import ContextMenuSheet, {
  type ContextMenuAction,
} from '@/components/ContextMenuSheet';
import Floaters from '@/components/aciertitos/Floaters';
import { BigSmiley, Sticker } from '@/components/aciertitos/Faces';
import PartyLayer, { type PartyShot } from '@/components/aciertitos/PartyLayer';
import { useShake } from '@/components/aciertitos/motion';
import { useTheme } from '@/hooks/useTheme';
import { useAciertitos } from '@/hooks/useAciertitos';
import { ofYear, yearsOf, type Aciertito } from '@/services/aciertitos/model';
import { hashOf, type PartySize } from '@/services/aciertitos/party';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';

/** Fiestas a la vez como mucho: más ya es ruido (y trabajo para el móvil). */
const MAX_SHOTS = 4;
/** Cuánto se tarda en soltar la fiesta de bienvenida al entrar. */
const WELCOME_MS = 450;
/** Lo grande que se pone el huevo del «aún no hay nada». */
const EGG = 72;

/** Cada tarjeta entra a su manera (la que le toca por su id). */
const ENTRANCES: (() => BaseAnimationBuilder)[] = [
  () => BounceIn.duration(700),
  () => ZoomIn.springify().damping(9),
  () => RotateInDownLeft.duration(600),
  () => FlipInEasyX.duration(600),
  () => LightSpeedInRight.duration(500),
  () => StretchInX.duration(450),
  () => SlideInLeft.springify().damping(10),
];

const entranceFor = (id: string, index: number) =>
  ENTRANCES[hashOf(id) % ENTRANCES.length]()
    .delay(Math.min(index, 8) * 70)
    .reduceMotion(ReduceMotion.System);

/** Cada tarjeta, un poco torcida (±1,5°), según su id. */
const tiltOf = (id: string) => ((hashOf(id) % 31) - 15) / 10;

export default function AciertitosScreen() {
  return (
    <TechGate>
      <AciertitosBody />
    </TechGate>
  );
}

function AciertitosBody() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const { list, synced, actions } = useAciertitos();
  const [now] = useState(() => Date.now());
  const years = useMemo(() => yearsOf(list, now), [list, now]);
  const [year, setYear] = useState(() => new Date(now).getFullYear());
  const rows = useMemo(() => ofYear(list, year), [list, year]);
  const [menu, setMenu] = useState<Aciertito | null>(null);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(
    null,
  );

  // ── La fiesta ──
  const [shots, setShots] = useState<PartyShot[]>([]);
  const nextShot = useRef(1);
  const shake = useShake();
  const fire = useCallback((size: PartySize) => {
    const id = nextShot.current++;
    setShots((all) => [...all.slice(-(MAX_SHOTS - 1)), { id, size }]);
  }, []);
  const endShot = useCallback(
    (id: number) => setShots((all) => all.filter((s) => s.id !== id)),
    [],
  );
  const mega = useCallback(() => {
    fire('mega');
    shake.play();
  }, [fire, shake]);

  // Al entrar, una lluvia chica de bienvenida.
  React.useEffect(() => {
    const id = setTimeout(() => fire('mini'), WELCOME_MS);
    return () => clearTimeout(id);
  }, [fire]);

  const saveEdit = () => {
    if (editing) actions.corregir(editing.id, editing.text);
    setEditing(null);
  };

  const menuActions: ContextMenuAction[] = menu
    ? [
        {
          key: 'edit',
          label: 'Corregir el texto',
          icon: 'edit',
          onPress: () => setEditing({ id: menu.id, text: menu.text }),
        },
        {
          key: 'next',
          label: `Pasarlo a ${menu.year + 1}`,
          icon: 'redo',
          onPress: () => actions.moverDeAño(menu.id, menu.year + 1),
        },
        {
          key: 'del',
          label: 'Borrar',
          icon: 'delete-outline',
          destructive: true,
          onPress: () => {
            const a = menu;
            void confirmAsync({
              title: '¿Borrar este aciertito?',
              message: a.text,
              confirmLabel: 'Borrar',
              destructive: true,
            }).then((ok) => ok && actions.borrar(a.id));
          },
        },
      ]
    : [];

  return (
    <View style={styles.screen}>
      <Floaters />
      <Animated.View style={[styles.flex, shake.style]}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode="interactive"
          contentContainerStyle={styles.content}
        >
          <View style={styles.hero}>
            <BigSmiley onMini={() => fire('mini')} onMega={mega} />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            {years.map((y) => (
              <FilterChip
                key={y}
                label={String(y)}
                selected={y === year}
                onPress={() => setYear(y)}
                accessibilityRole="tab"
              />
            ))}
          </ScrollView>

          <AddLine
            label="Apuntar un aciertito"
            placeholder={`¿Qué salió bien en ${year}?`}
            onSubmit={(text) => {
              actions.apuntar(list, year, text);
              h.party();
              mega();
            }}
          />

          {rows.length ? (
            rows.map((a, i) => {
              const isEditing = editing?.id === a.id;
              return (
                // La entrada va en el envoltorio y la inclinación dentro: si
                // fueran el mismo elemento, la animación pisaría el `transform`.
                <Animated.View key={a.id} entering={entranceFor(a.id, i)}>
                  <View
                    style={[
                      styles.card,
                      { transform: [{ rotate: `${tiltOf(a.id)}deg` }] },
                    ]}
                  >
                    <Sticker
                      emoji={a.sticker}
                      seed={a.id}
                      onPress={() => fire('mini')}
                    />
                    {isEditing ? (
                      <TextInput
                        autoFocus
                        multiline
                        value={editing.text}
                        onChangeText={(text) => setEditing({ id: a.id, text })}
                        onBlur={saveEdit}
                        onSubmitEditing={saveEdit}
                        submitBehavior="blurAndSubmit"
                        returnKeyType="done"
                        style={[styles.text, styles.input]}
                        accessibilityLabel="Corregir el aciertito"
                      />
                    ) : (
                      <Pressable
                        onPress={() => {
                          h.menuOpen();
                          setMenu(a);
                        }}
                        style={({ pressed }) => [
                          styles.textHit,
                          pressed && styles.pressed,
                        ]}
                        accessibilityRole="button"
                        accessibilityHint="Toca para corregirlo, pasarlo de año o borrarlo"
                      >
                        <Text style={styles.text}>{a.text}</Text>
                        <ByBadge by={a.by} />
                      </Pressable>
                    )}
                  </View>
                </Animated.View>
              );
            })
          ) : synced || list.length ? (
            <View style={styles.empty}>
              <Sticker
                emoji="🥚"
                seed={`huevo${year}`}
                size={EGG}
                bubble={EGG * 2}
                onPress={() => fire('mini')}
              />
            </View>
          ) : null}
        </ScrollView>
      </Animated.View>

      <PartyLayer shots={shots} onDone={endShot} />

      <ContextMenuSheet
        visible={!!menu}
        onClose={() => setMenu(null)}
        title={menu?.text}
        actions={menuActions}
      />
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    flex: { flex: 1 },
    content: {
      padding: spacing.md,
      paddingBottom: spacing.xl,
      gap: spacing.sm,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    hero: { alignItems: 'center', paddingVertical: spacing.sm },
    chips: { gap: spacing.xs, paddingVertical: spacing.xs },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      backgroundColor: t.card,
      borderRadius: radii.xl,
    },
    textHit: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
      minHeight: TouchTarget.live,
    },
    pressed: { opacity: 0.7 },
    text: { ...typography.title, color: t.text, flex: 1 },
    input: { paddingVertical: spacing.sm },
    empty: { alignItems: 'center', paddingVertical: spacing.lg },
  });

/**
 * Equipo técnico · la entrada (`13-inventario-tecnico.md` §5.1): se entra
 * desde Ajustes con la contraseña (`TechGate`).
 *
 * - Buscar en el inventario, arriba (lleva al inventario con el teclado
 *   abierto).
 * - El inventario por zonas (con su color de cinta) y los **avisos**:
 *   averiado, por probar, no aparece, de personas, sin sitio. Tocar = la
 *   lista filtrada.
 * - **Revisar** un sitio o una caja (y las revisiones a medias) y el **día
 *   de pruebas** (F5).
 * - Los **montajes** que vienen (el resto, en «Montajes») y las
 *   **instalaciones** activas, con dónde están.
 * - Los **mapeos de direcciones** (`14-mapeo-de-direcciones.md`); al
 *   entrar, el de Edificio Hucha se crea solo en Villancicos (semilla).
 * - Los **fallitos** de cada año (`services/fallitos`): lo que salió mal,
 *   para no repetirlo; y sus **aciertitos** (`services/aciertitos`), lo que
 *   salió bien, para celebrarlo.
 * - La primera vez, los pasos: lugares → alta en ráfaga.
 * - **Escanear** (barra): un código conocido abre su pieza; uno nuevo se da
 *   de alta o se le pone a algo (`useEscanearAbrir`).
 */
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableFeedback } from 'heroui-native';
import TechGate from '@/components/montaje/KeyPrompt';
import { ProgressBar } from '@/components/montaje/parts';
import BottomBar, { BOTTOM_BAR_SPACE } from '@/components/ui/BottomBar';
import { MaterialIcons } from '@/components/ui/icons';
import {
  BlockTitle,
  SyncLine,
  ZoneDot,
  estadoIcon,
  estadoTone,
} from '@/components/inventario/parts';
import { useEscanearAbrir } from '@/components/inventario/useEscanearAbrir';
import { useTheme } from '@/hooks/useTheme';
import { useInventarioIndex, useInventarioState } from '@/hooks/useInventario';
import { useMontajes } from '@/hooks/useMontajes';
import { useMapeoSemilla, useMapeos } from '@/hooks/useMapeos';
import MapeoCard from '@/components/mapeo/MapeoCard';
import { useAccessKeys } from '@/hooks/useAccessKeys';
import { useFallitos } from '@/hooks/useFallitos';
import { ofYear } from '@/services/fallitos/model';
import { useAciertitos } from '@/hooks/useAciertitos';
import { ofYear as aciertitosDelAño } from '@/services/aciertitos/model';
import {
  abiertas,
  avisos,
  lugarLabel,
  paraProbar,
  porZona,
  totales,
  type Aviso,
} from '@/services/inventario';
import { dateLabel, pctLabel } from '@/services/montaje';
import { confirmAsync } from '@/utils/confirmDialog';
import { openCantoral } from '@/utils/cantoralNavigation';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';

type Glyph = keyof typeof MaterialIcons.glyphMap;

export default function TecnicaScreen() {
  return (
    <TechGate>
      <TecnicaBody />
    </TechGate>
  );
}

const AVISO_ICON: Partial<Record<Aviso['id'], Glyph>> = {
  noAparece: 'search-off',
  personas: 'person',
  sinSitio: 'help-outline',
};

function TecnicaBody() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const state = useInventarioState();
  const ix = useInventarioIndex();
  const montajes = useMontajes();
  // El mapeo de Edificio Hucha entra solo en Villancicos (semilla).
  useMapeoSemilla();
  const mapeos = useMapeos();
  const keys = useAccessKeys();
  const escanear = useEscanearAbrir();
  const fallitos = useFallitos();
  const fallitosAño = useMemo(
    () => ofYear(fallitos.list, new Date().getFullYear()),
    [fallitos.list],
  );
  const fallitosPorArreglar = fallitosAño.filter((f) => !f.done).length;
  const aciertitos = useAciertitos();
  const aciertitosAño = useMemo(
    () => aciertitosDelAño(aciertitos.list, new Date().getFullYear()).length,
    [aciertitos.list],
  );

  const zonas = useMemo(() => porZona(ix), [ix]);
  const alerts = useMemo(() => avisos(ix), [ix]);
  const tot = useMemo(() => totales(ix), [ix]);
  const proximos = montajes.active.filter((m) => m.kind !== 'fija').slice(0, 3);
  const instalaciones = montajes.active.filter((m) => m.kind === 'fija');
  const probar = useMemo(() => paraProbar(ix).length, [ix]);
  const aMedias = useMemo(() => abiertas(ix).length, [ix]);
  const sinLugares = ix.inv.lugares.length === 0;
  const sinMaterial = ix.inv.piezas.length === 0;

  const inv = (f: object) =>
    openCantoral('Inventario', { f: JSON.stringify(f) });

  return (
    <View style={styles.screen}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: BOTTOM_BAR_SPACE + insets.bottom + spacing.lg },
        ]}
      >
        <SyncLine online={state.online} pending={state.pending} />

        <Pressable
          onPress={() => openCantoral('Inventario', { focus: '1' })}
          style={({ pressed }) => [styles.search, pressed && styles.pressed]}
          accessibilityRole="search"
          accessibilityLabel="Buscar en el inventario"
        >
          <MaterialIcons name="search" size={22} color={t.textMuted} />
          <Text style={styles.searchText}>Buscar material…</Text>
        </Pressable>

        {sinLugares || sinMaterial ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Para empezar</Text>
            <Step
              n={1}
              done={!sinLugares}
              title="Los lugares y las cajas"
              text="Iglesia, Salón de actos… y las cajas: Ricky, la bolsa de regletas…"
              onPress={() => openCantoral('Lugares')}
              styles={styles}
            />
            <Step
              n={2}
              done={!sinMaterial}
              title="Dar de alta en ráfaga"
              text="Eliges dónde, tocas chips («XLR», «10 m», «×12») y Añadir."
              onPress={() => openCantoral('Alta')}
              styles={styles}
            />
          </View>
        ) : null}

        {!sinMaterial ? (
          <>
            <BlockTitle
              title="Inventario"
              action="Ver todo"
              onAction={() => openCantoral('Inventario')}
            />
            <PressableFeedback
              onPress={() => openCantoral('Inventario')}
              style={styles.card}
              accessibilityRole="button"
              accessibilityLabel={`${tot.unidades} unidades en ${tot.fichas} fichas. Ver el inventario`}
            >
              <PressableFeedback.Highlight />
              <View style={styles.totLine}>
                <Text style={styles.big}>{tot.unidades}</Text>
                <Text style={styles.meta}>
                  unidades · {tot.fichas} cosas distintas
                </Text>
              </View>
            </PressableFeedback>
            {zonas.map((z) => (
              <PressableFeedback
                key={z.lugar.id}
                onPress={() => inv({ lugares: [z.lugar.id] })}
                style={styles.row}
                accessibilityRole="button"
                accessibilityLabel={`${z.lugar.name}, ${z.n} unidades`}
              >
                <PressableFeedback.Highlight />
                <ZoneDot color={z.color} size={14} reserve />
                <Text style={styles.rowTitle}>{z.lugar.name}</Text>
                <Text style={styles.rowN}>{z.n}</Text>
                <MaterialIcons
                  name="chevron-right"
                  size={22}
                  color={t.textMuted}
                />
              </PressableFeedback>
            ))}
          </>
        ) : null}

        {alerts.length ? (
          <>
            <BlockTitle title="Pide atención" />
            <View style={styles.alerts}>
              {alerts.map((a) => {
                const isEstado = !(a.id in AVISO_ICON);
                const color = isEstado
                  ? estadoTone(t, a.id as Parameters<typeof estadoIcon>[0])
                  : t.textSecondary;
                const icon = isEstado
                  ? estadoIcon(a.id as Parameters<typeof estadoIcon>[0])
                  : (AVISO_ICON[a.id] as Glyph);
                return (
                  <PressableFeedback
                    key={a.id}
                    onPress={() => inv(a.filtro)}
                    style={styles.alert}
                    accessibilityRole="button"
                    accessibilityLabel={`${a.label}: ${a.n}`}
                  >
                    <PressableFeedback.Highlight />
                    <MaterialIcons name={icon} size={22} color={color} />
                    <Text style={styles.alertN}>{a.n}</Text>
                    <Text style={styles.alertLabel} numberOfLines={2}>
                      {a.label}
                    </Text>
                  </PressableFeedback>
                );
              })}
            </View>
          </>
        ) : null}

        {!sinMaterial ? (
          <>
            <BlockTitle title="Revisar y probar" />
            <Pressable
              onPress={() => openCantoral('Revisar')}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`Revisar un sitio o una caja${aMedias ? `, ${aMedias} a medias` : ''}`}
            >
              <MaterialIcons
                name="fact-check"
                size={22}
                color={t.textSecondary}
              />
              <Text style={styles.rowTitle}>Revisar un sitio o una caja</Text>
              {aMedias ? (
                <Text style={styles.meta}>{aMedias} a medias</Text>
              ) : null}
              <MaterialIcons
                name="chevron-right"
                size={22}
                color={t.textMuted}
              />
            </Pressable>
            {probar ? (
              <Pressable
                onPress={() => openCantoral('Pruebas')}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Día de pruebas: ${probar} cosas`}
              >
                <MaterialIcons name="build" size={22} color={t.textSecondary} />
                <Text style={styles.rowTitle}>Día de pruebas</Text>
                <Text style={styles.rowN}>{probar}</Text>
                <MaterialIcons
                  name="chevron-right"
                  size={22}
                  color={t.textMuted}
                />
              </Pressable>
            ) : null}
          </>
        ) : null}

        {instalaciones.length ? (
          <>
            <BlockTitle title="Instalaciones" />
            {instalaciones.map((m) => {
              const montada = !!ix.inv.salidas[m.id];
              const donde = m.lugar ? lugarLabel(ix, m.lugar) : undefined;
              return (
                <Pressable
                  key={m.id}
                  onPress={() => openCantoral('Montaje', { id: m.id })}
                  style={({ pressed }) => [
                    styles.row,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                >
                  <MaterialIcons
                    name="push-pin"
                    size={22}
                    color={montada ? t.accentText : t.textMuted}
                  />
                  <View style={styles.flex}>
                    <Text style={styles.stepTitle} numberOfLines={1}>
                      {m.title}
                    </Text>
                    <Text style={styles.meta} numberOfLines={1}>
                      {[
                        montada ? 'Montada' : 'Sin montar',
                        donde,
                        m.hasta ? `hasta el ${dateLabel(m.hasta)}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={22}
                    color={t.textMuted}
                  />
                </Pressable>
              );
            })}
          </>
        ) : null}

        <BlockTitle
          title="Montajes"
          action={
            montajes.active.length || montajes.archived.length
              ? 'Todos'
              : undefined
          }
          onAction={() => openCantoral('Montajes')}
        />
        {proximos.length ? (
          proximos.map((m) => (
            <PressableFeedback
              key={m.id}
              onPress={() => openCantoral('Montaje', { id: m.id })}
              style={styles.card}
              accessibilityRole="button"
              accessibilityLabel={[m.title, dateLabel(m.date), m.place]
                .filter(Boolean)
                .join(', ')}
            >
              <PressableFeedback.Highlight />
              {/* La misma tarjeta que en «Montajes»: título y su flecha. */}
              <View style={styles.cardHead}>
                <Text style={[styles.cardTitle, styles.flex]} numberOfLines={2}>
                  {m.title}
                </Text>
                <MaterialIcons
                  name="chevron-right"
                  size={24}
                  color={t.textMuted}
                />
              </View>
              {m.date || m.place ? (
                <Text style={styles.when} numberOfLines={1}>
                  {[dateLabel(m.date), m.place].filter(Boolean).join(' · ')}
                </Text>
              ) : null}
              {m.pct?.mat !== undefined ? (
                <View style={styles.barLine}>
                  <Text style={styles.meta}>Material</Text>
                  <ProgressBar
                    pct={m.pct.mat}
                    tone={m.pct.mat >= 1 ? 'success' : 'accent'}
                    style={styles.flex}
                  />
                  <Text style={[styles.meta, styles.pct]}>
                    {pctLabel(m.pct.mat)}
                  </Text>
                </View>
              ) : null}
            </PressableFeedback>
          ))
        ) : (
          <Pressable
            onPress={() => openCantoral('Montajes')}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <MaterialIcons
              name="construction"
              size={22}
              color={t.textSecondary}
            />
            <Text style={styles.rowTitle}>Ningún montaje a la vista</Text>
            <MaterialIcons name="chevron-right" size={22} color={t.textMuted} />
          </Pressable>
        )}

        <BlockTitle
          title="Mapeos de direcciones"
          action={
            mapeos.active.length || mapeos.archived.length ? 'Todos' : undefined
          }
          onAction={() => openCantoral('Mapeos')}
        />
        {mapeos.active.length ? (
          mapeos.active
            .slice(0, 3)
            .map((m) => (
              <MapeoCard
                key={m.id}
                m={m}
                onPress={() => openCantoral('Mapeo', { id: m.id })}
              />
            ))
        ) : (
          <Pressable
            onPress={() => openCantoral('Mapeos')}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <MaterialIcons name="cable" size={22} color={t.textSecondary} />
            <Text style={styles.rowTitle}>
              Importar un mapeo de direcciones
            </Text>
            <MaterialIcons name="chevron-right" size={22} color={t.textMuted} />
          </Pressable>
        )}

        <BlockTitle title="Fallitos" />
        <Pressable
          onPress={() => openCantoral('Fallitos')}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Fallitos: ${fallitosPorArreglar} por arreglar este año`}
        >
          <MaterialIcons name="flag" size={22} color={t.textSecondary} />
          <View style={styles.flex}>
            <Text style={styles.stepTitle}>Lo que salió mal cada año</Text>
            <Text style={styles.meta}>
              {fallitosAño.length
                ? `${fallitosPorArreglar} por arreglar este año`
                : 'Para no repetirlo el año que viene'}
            </Text>
          </View>
          <MaterialIcons name="chevron-right" size={22} color={t.textMuted} />
        </Pressable>

        <BlockTitle title="Aciertitos" />
        <Pressable
          onPress={() => openCantoral('Aciertitos')}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Aciertitos: ${aciertitosAño} este año`}
        >
          <Text style={styles.rowEmoji}>🥳</Text>
          <View style={styles.flex}>
            <Text style={styles.stepTitle}>Lo que salió bien cada año</Text>
            <Text style={styles.meta}>
              {aciertitosAño ? `🎉 ${aciertitosAño} este año` : '🥚'}
            </Text>
          </View>
          <MaterialIcons name="chevron-right" size={22} color={t.textMuted} />
        </Pressable>
      </ScrollView>

      {escanear.element}

      <BottomBar
        items={[
          {
            key: 'add',
            icon: 'add',
            label: 'Dar de alta',
            primary: true,
            showLabel: true,
            live: true,
            onPress: () => openCantoral('Alta'),
          },
          {
            key: 'scan',
            icon: 'qr-code-scanner',
            label: 'Escanear',
            live: true,
            onPress: escanear.abrir,
          },
          {
            key: 'lugares',
            icon: 'place',
            label: 'Lugares',
            live: true,
            onPress: () => openCantoral('Lugares'),
          },
          {
            key: 'lock',
            icon: 'lock',
            label: 'Cerrar con llave en este móvil',
            pin: true,
            live: true,
            onPress: () =>
              void confirmAsync({
                title: '¿Cerrar el área técnica?',
                message:
                  'En este móvil se volverá a pedir la contraseña para entrar.',
                confirmLabel: 'Cerrar',
              }).then((ok) => ok && keys.forget('tecnico')),
          },
        ]}
      />
    </View>
  );
}

function Step({
  n,
  done,
  title,
  text,
  onPress,
  styles,
}: {
  n: number;
  done: boolean;
  title: string;
  text: string;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.step, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Paso ${n}: ${title}${done ? ', hecho' : ''}`}
    >
      <View style={[styles.stepN, done && styles.stepDone]}>
        {done ? (
          <MaterialIcons name="check" size={20} color={t.success} />
        ) : (
          <Text style={styles.stepNText}>{n}</Text>
        )}
      </View>
      <View style={styles.flex}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.meta}>{text}</Text>
      </View>
    </Pressable>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    content: {
      padding: spacing.md,
      gap: spacing.sm,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    flex: { flex: 1 },
    pressed: { opacity: 0.7 },
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: t.card,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
    },
    searchText: { ...typography.body, color: t.textMuted },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      gap: spacing.xs,
      minHeight: TouchTarget.live,
      overflow: 'hidden',
    },
    cardTitle: { ...typography.h3, color: t.text },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    pct: { fontVariant: ['tabular-nums'], minWidth: 44, textAlign: 'right' },
    when: { ...typography.subhead, color: t.textSecondary },
    meta: { ...typography.caption, color: t.textSecondary },
    totLine: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
    big: {
      ...typography.h1,
      color: t.text,
      fontVariant: ['tabular-nums'],
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: t.card,
      borderRadius: radii.lg,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
      overflow: 'hidden',
    },
    rowTitle: { ...typography.title, color: t.text, flex: 1 },
    rowEmoji: { ...typography.h2 },
    rowN: {
      ...typography.title,
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    alerts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    alert: {
      flexBasis: '47%',
      flexGrow: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: t.card,
      borderRadius: radii.lg,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
      overflow: 'hidden',
    },
    alertN: {
      ...typography.h3,
      color: t.text,
      fontVariant: ['tabular-nums'],
    },
    alertLabel: { ...typography.subhead, color: t.textSecondary, flex: 1 },
    barLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    step: {
      flexDirection: 'row',
      gap: spacing.md,
      alignItems: 'flex-start',
      paddingVertical: spacing.sm,
      minHeight: TouchTarget.live,
    },
    stepN: {
      width: 32,
      height: 32,
      borderRadius: radii.pillFull,
      backgroundColor: t.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepDone: { backgroundColor: t.backgroundSunken },
    stepNText: {
      ...typography.button,
      color: t.accentText,
      fontVariant: ['tabular-nums'],
    },
    stepTitle: { ...typography.title, color: t.text },
  });

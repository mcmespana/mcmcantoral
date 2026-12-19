/**
 * Un canal del mapeo (`14-mapeo-de-direcciones.md` §6), **en texto y sin
 * cajitas**: se lee de un vistazo, de pie y con un cable en la mano.
 *
 *     F2   Chica 2                        ⚠    ( ◯ )
 *          Unidireccional 2 · Shure Beta
 *          QU-PAC D2 → IP22   DCA 5 y 6
 *
 * - A la izquierda, lo que busca quien mira: el **fader** (Todo, Mesa), el
 *   **canal de la caja** (Escenario) o la salida de la mesa.
 * - El título es **de quién es** («Chica 2»); el tipo de micro, debajo.
 * - Una línea con el recorrido; lo que el documento no asegura, en ámbar.
 * - A la derecha, el botón de estado de 56 pt.
 *
 * En fila (móvil), en **tira** (`strip`, iPad: como los faders de la mesa,
 * de cuatro en cuatro) o en **tarjeta** (`tarjeta`, 18/12/2026: más alta,
 * con cada dato en su casilla: micro, caja, mesa, destino, DCA). Lo que dice
 * sale de `tarjetaCanal` (lógica pura).
 *
 * Cada canal lleva el dibujo de lo que es (19/12/2026: micro, guitarra,
 * bajo, teclado, violín, batería…, `iconoDe`) en el color de su tipo: así
 * no son todas iguales y se encuentra la guitarra sin leer.
 */
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { h } from '@/utils/haptics';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  estadoLabel,
  iconoDe,
  inalambrico,
  tipoDe,
  type Canal,
  type Estado,
  type Hallazgo,
  type Marca,
  type Seccion,
} from '@/services/mapeo';
import { tarjetaCanal, type Tramo } from '@/services/mapeo/vistas';
import {
  EstadoBoton,
  NIVEL_ICON,
  SignalIcon,
  mono,
  nivelTono,
  type Glyph,
} from './parts';

export type Vista = 'mesa' | 'escenario' | 'todo';

export interface CanalCardProps {
  c: Canal;
  sec: Seccion;
  vista: Vista;
  estado: Estado;
  marca?: Marca;
  /** El medio, también si lo comparte con la fila de arriba. */
  medio?: string;
  hallazgos: Hallazgo[];
  /** Para un DCA: cuántos canales lleva. */
  dcaCount?: number;
  strip?: boolean;
  /** Tarjeta de verdad: cada dato con su etiqueta. */
  tarjeta?: boolean;
  selected?: boolean;
  /** Seleccionando varios: si está elegido (sin él, no se selecciona). */
  checked?: boolean;
  onPress: () => void;
  onEstado: () => void;
  onOpciones: () => void;
}

export default function CanalCard(p: CanalCardProps) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const { c, estado } = p;
  const x = tarjetaCanal(c, p.sec, p.vista, p.medio, p.dcaCount);
  // Las ideas de mejora no marcan el canal: no hay nada mal.
  const malos = p.hallazgos.filter((y) => y.nivel !== 'mejora');
  const peor = malos.find((y) => y.nivel === 'error') ?? malos[0];
  const quieto = x.libre || x.virtual;
  const icono = (size: number) => (
    <SignalIcon
      tipo={tipoDe(c, p.sec.k)}
      icono={iconoDe(c, p.sec.k)}
      size={size}
      dim={x.libre}
      wireless={inalambrico(c)}
    />
  );

  const a11y = [
    x.hero !== '—' ? x.hero : '',
    x.titulo,
    x.sub,
    x.ruta.map((r) => r.t).join(''),
    x.dca,
    quieto ? '' : estadoLabel(estado),
    p.marca?.by ? `marcó ${p.marca.by}` : '',
    malos.length
      ? `${malos.length} cosa${malos.length === 1 ? '' : 's'} por revisar`
      : '',
  ]
    .filter(Boolean)
    .join(', ');

  const boton =
    p.checked !== undefined ? (
      <Pressable
        onPress={() => {
          h.select();
          p.onPress();
        }}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: p.checked }}
        accessibilityLabel={`Elegir ${x.hero} ${x.titulo}`}
        style={styles.check}
      >
        <MaterialIcons
          name={p.checked ? 'check-box' : 'check-box-outline-blank'}
          size={28}
          color={p.checked ? t.text : t.textSecondary}
        />
      </Pressable>
    ) : quieto ? null : (
      <EstadoBoton
        estado={estado}
        label={`${x.hero} ${x.titulo}`}
        onPress={p.onEstado}
        onLongPress={p.onOpciones}
      />
    );

  const aviso = peor ? (
    <MaterialIcons
      name={NIVEL_ICON[peor.nivel]}
      size={18}
      color={nivelTono(t, peor.nivel)}
      accessibilityElementsHidden
    />
  ) : null;

  const ruta = x.ruta.length ? (
    <Text style={styles.ruta} numberOfLines={p.strip ? 2 : 1}>
      <Text style={styles.rutaMono}>
        <Ruta tramos={x.ruta} duda={t.accentText} />
      </Text>
      {x.dca ? <Text style={styles.dca}>{`   ${x.dca}`}</Text> : null}
    </Text>
  ) : x.dca ? (
    <Text style={styles.dca}>{x.dca}</Text>
  ) : null;

  const sel = (p.selected || p.checked) && styles.selected;

  if (p.tarjeta) {
    const campos = camposTarjeta(c, p.sec, p.medio, x.dca, x.sub);
    return (
      <View style={[styles.card, x.libre && styles.libre, sel]}>
        <View style={styles.cardHead}>
          <Pressable
            onPress={p.onPress}
            onLongPress={quieto ? undefined : p.onOpciones}
            accessibilityRole="button"
            accessibilityLabel={a11y}
            style={({ pressed }) => [
              styles.cardHeadMain,
              pressed && styles.pressed,
            ]}
          >
            {icono(48)}
            <View style={styles.flex}>
              <View style={styles.titleLine}>
                <Text
                  style={[styles.title, x.libre && styles.muted]}
                  numberOfLines={2}
                >
                  {x.titulo}
                </Text>
                {aviso}
              </View>
              <View style={styles.metaLine}>
                <Text
                  style={[
                    styles.cardHero,
                    quieto && styles.muted,
                    x.heroDuda && { color: t.accentText },
                  ]}
                  numberOfLines={1}
                >
                  {x.hero}
                </Text>
                {x.sub ? (
                  <Text style={[styles.sub, styles.flex]} numberOfLines={2}>
                    {x.sub}
                  </Text>
                ) : null}
              </View>
            </View>
          </Pressable>
          {boton}
        </View>
        {campos.length ? (
          <Pressable
            onPress={p.onPress}
            accessible={false}
            style={styles.campos}
          >
            {campos.map((f) => (
              <View key={f.k} style={styles.campo}>
                <View style={styles.campoHead}>
                  <MaterialIcons
                    name={f.i}
                    size={13}
                    color={t.textMuted}
                    accessibilityElementsHidden
                  />
                  <Text style={styles.campoK}>{f.k}</Text>
                </View>
                <Text
                  style={[
                    styles.campoV,
                    f.mono && styles.rutaMono,
                    f.duda && { color: t.accentText },
                  ]}
                  numberOfLines={2}
                >
                  {f.v}
                </Text>
              </View>
            ))}
          </Pressable>
        ) : null}
      </View>
    );
  }

  if (p.strip) {
    return (
      // El botón de estado va al lado de la zona que abre el detalle, no
      // dentro (un botón no puede llevar otro dentro).
      <View style={[styles.strip, x.libre && styles.libre, sel]}>
        <Pressable
          onPress={p.onPress}
          onLongPress={quieto ? undefined : p.onOpciones}
          accessibilityRole="button"
          accessibilityLabel={a11y}
          style={({ pressed }) => [styles.stripMain, pressed && styles.pressed]}
        >
          <View style={styles.stripHead}>
            <Text
              style={[
                styles.stripHero,
                quieto && styles.muted,
                x.heroDuda && { color: t.accentText },
              ]}
            >
              {x.hero}
            </Text>
            <View style={styles.stripIcons}>
              {aviso}
              {icono(36)}
            </View>
          </View>
          <Text
            style={[styles.title, x.libre && styles.muted]}
            numberOfLines={2}
          >
            {x.titulo}
          </Text>
          {x.sub ? (
            <Text style={styles.sub} numberOfLines={2}>
              {x.sub}
            </Text>
          ) : null}
          {ruta}
        </Pressable>
        {boton}
      </View>
    );
  }

  return (
    <View style={[styles.row, x.libre && styles.libre, sel]}>
      <Pressable
        onPress={p.onPress}
        onLongPress={quieto ? undefined : p.onOpciones}
        accessibilityRole="button"
        accessibilityLabel={a11y}
        style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
      >
        <Text
          style={[
            styles.hero,
            quieto && styles.muted,
            x.heroDuda && { color: t.accentText },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {x.hero}
        </Text>
        {icono(36)}
        <View style={styles.flex}>
          <View style={styles.titleLine}>
            <Text
              style={[styles.title, x.libre && styles.muted]}
              numberOfLines={1}
            >
              {x.titulo}
            </Text>
            {aviso}
          </View>
          {x.sub ? (
            <Text style={styles.sub} numberOfLines={1}>
              {x.sub}
            </Text>
          ) : null}
          {ruta}
        </View>
      </Pressable>
      {boton}
    </View>
  );
}

interface Campo {
  k: string;
  /** Su iconito, al lado de la etiqueta. */
  i: Glyph;
  v: string;
  mono?: boolean;
  duda?: boolean;
}

/** Las casillas de la tarjeta: lo que tenga el canal, con su etiqueta. */
function camposTarjeta(
  c: Canal,
  sec: Seccion,
  medio: string | undefined,
  dca: string,
  /** Lo que ya dice debajo del nombre: no se repite en una casilla. */
  sub = '',
): Campo[] {
  const duda = (v?: string) => !!v && /\?|revisar/i.test(v);
  const out: Campo[] = [];
  const add = (k: string, i: Glyph, v: string | undefined, mono?: boolean) => {
    const t = (v ?? '').trim();
    if (t && t !== '-' && t !== '—')
      out.push({ k, i, v: t, mono, duda: duda(t) });
  };
  if (sec.k === 'salidas') {
    add('Destino', 'place', c.destino);
    add('Salida de la mesa', 'output', c.mesa, true);
    add('Por la caja', 'input', c.manguera, true);
    add('Cable', 'cable', medio ?? c.medio);
  } else {
    const m = (medio ?? c.medio ?? '').trim();
    if (m && !sub.includes(m)) add('Micro / medio', 'mic-none', m);
    add('Destino', 'place', c.destino);
    add('Caja', 'input', c.manguera, true);
    add('Mesa', 'tune', c.mesa, true);
    add('DCA', 'view-week', dca.replace(/^DCA\s*/, ''));
  }
  for (const [k, v] of Object.entries(c.extra ?? {}))
    add(k, 'label-outline', v);
  return out;
}

/** «QU-PAC D2 → IP22», con lo dudoso en ámbar. */
function Ruta({ tramos, duda }: { tramos: Tramo[]; duda: string }) {
  return (
    <>
      {tramos.map((r, i) => (
        <Text key={i} style={r.duda ? { color: duda } : undefined}>
          {r.t}
        </Text>
      ))}
    </>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1, gap: 2 },
    pressed: { opacity: 0.7 },
    muted: { color: t.textMuted },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.card,
      borderRadius: radii.lg,
      paddingRight: spacing.xs,
      minHeight: TouchTarget.live + spacing.md,
    },
    rowMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingLeft: spacing.md,
      paddingVertical: spacing.sm + 2,
      alignSelf: 'stretch',
    },
    selected: { backgroundColor: t.cardSelected },
    libre: { backgroundColor: 'transparent' },
    // El fader (F12, E3): estrecho, que el nombre se lleve el sitio.
    hero: {
      ...typography.subhead,
      fontWeight: '700',
      color: t.text,
      fontFamily: mono,
      fontVariant: ['tabular-nums'],
      width: 38,
    },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      paddingRight: spacing.xs,
      paddingTop: spacing.sm,
      gap: spacing.sm,
    },
    cardHead: { flexDirection: 'row', alignItems: 'center' },
    cardHeadMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm + 2,
      alignSelf: 'stretch',
    },
    // El fader, en su plaquita neutra: el color ya lo pone el icono.
    cardHero: {
      ...typography.caption,
      fontWeight: '800',
      color: t.text,
      fontFamily: mono,
      fontVariant: ['tabular-nums'],
      backgroundColor: t.backgroundSunken,
      borderRadius: radii.xs,
      paddingHorizontal: spacing.xs + 2,
      paddingVertical: 1,
      overflow: 'hidden',
    },
    metaLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
    },
    stripIcons: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    campos: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      rowGap: spacing.sm,
      columnGap: spacing.md,
      paddingRight: spacing.sm,
      paddingTop: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    campo: { flexBasis: '44%', flexGrow: 1, gap: 1 },
    campoHead: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    campoK: {
      ...typography.caption,
      color: t.textMuted,
      fontWeight: '600',
    },
    campoV: { ...typography.subhead, color: t.text },
    check: {
      width: TouchTarget.live,
      height: TouchTarget.live,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    title: { ...typography.title, color: t.text, flexShrink: 1 },
    sub: { ...typography.subhead, color: t.textSecondary },
    ruta: { ...typography.subhead, color: t.text },
    rutaMono: { fontFamily: mono, fontVariant: ['tabular-nums'] },
    dca: {
      ...typography.caption,
      color: t.textSecondary,
      fontWeight: '600',
    },
    strip: {
      flex: 1,
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.sm,
      paddingTop: spacing.md,
      gap: spacing.xs,
      minHeight: 188,
    },
    stripMain: { flex: 1, gap: 2, alignItems: 'flex-start' },
    stripHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      alignSelf: 'stretch',
      marginBottom: spacing.xs,
    },
    stripHero: {
      ...typography.h2,
      color: t.text,
      fontFamily: mono,
      fontVariant: ['tabular-nums'],
    },
  });

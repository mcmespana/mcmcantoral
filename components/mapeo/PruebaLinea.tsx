/**
 * La prueba de línea (`14-mapeo-de-direcciones.md` §6): un canal cada vez,
 * enorme, por orden de fader. Quien está en la mesa abre el fader y quien
 * está en el escenario habla por el micro; con un toque en la barra:
 * **Suena** (probado), **No suena** (falla, y por qué) o **Saltar**.
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { ProgressBar } from '@/components/montaje/parts';
import { useTheme } from '@/hooks/useTheme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  dcasDe,
  estadoDe,
  faderLabel,
  inalambrico,
  medioDe,
  partes,
  puntoDe,
  sinDuda,
  iconoDe,
  tipoDe,
  type Canal,
  type Mapeo,
} from '@/services/mapeo';
import { DcaChips, EstadoTexto, Placa, SignalIcon } from './parts';

export default function PruebaLinea({
  mapeo,
  c,
  quedan,
  total,
  probados,
  saltados,
}: {
  mapeo: Mapeo;
  c: Canal | undefined;
  quedan: number;
  total: number;
  probados: number;
  saltados: number;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);

  const barra = (
    <View style={styles.progress}>
      <Text style={styles.progressText}>
        {probados} de {total} probados
        {saltados ? ` · ${saltados} saltados` : ''}
      </Text>
      <ProgressBar pct={total ? probados / total : 0} tone="success" tall />
    </View>
  );

  if (!c) {
    return (
      <View style={styles.wrap}>
        {barra}
        <View style={styles.done}>
          <MaterialIcons
            name={saltados ? 'skip-next' : 'verified'}
            size={64}
            color={saltados ? t.textSecondary : t.success}
          />
          <Text style={styles.doneTitle}>
            {saltados ? 'Solo quedan los saltados' : 'Todo probado'}
          </Text>
          <Text style={styles.doneSub}>
            {saltados
              ? 'Vuelve a ellos con «Repetir saltados» o sal de la prueba.'
              : 'Todos los canales del mapeo suenan. A por la prueba de sonido.'}
          </Text>
        </View>
      </View>
    );
  }

  const sec = mapeo.secciones.find((s) => s.id === c.s);
  const k = sec?.k === 'salidas' ? 'salidas' : 'entradas';
  const { nombre, quien } = partes(c.origen);
  const fader = faderLabel(c, sec);
  const punto = puntoDe(c, k);
  const medio = medioDe(mapeo, c).medio;
  const estado = estadoDe(mapeo, c.id);

  return (
    <View style={styles.wrap}>
      {barra}
      <View style={styles.card} accessibilityLiveRegion="polite">
        <View style={styles.top}>
          <Text
            style={styles.fader}
            accessibilityLabel={`Fader ${fader || c.mesa}`}
          >
            {fader || c.mesa || '—'}
          </Text>
          <SignalIcon
            tipo={tipoDe(c, k)}
            icono={iconoDe(c, k)}
            size={72}
            wireless={inalambrico(c)}
          />
        </View>
        <Text style={styles.name}>{nombre || c.origen}</Text>
        {quien ? <Text style={styles.quien}>{quien}</Text> : null}
        {medio ? <Text style={styles.medio}>{medio}</Text> : null}
        <View style={styles.placas}>
          {punto && !punto.directo ? (
            <Placa
              label={punto.caja}
              value={sinDuda(punto.canal) || '—'}
              hero
            />
          ) : null}
          {k === 'salidas' && c.destino ? (
            <Placa label="Hasta" value={c.destino} hero />
          ) : null}
          <Placa label="Mesa" value={c.mesa || '—'} hero />
        </View>
        <DcaChips dcas={dcasDe(c)} />
        {estado !== 'pend' ? (
          <EstadoTexto estado={estado} by={mapeo.estado[c.id]?.by} />
        ) : null}
      </View>
      <Text style={styles.next}>
        {quedan > 1 ? `Quedan ${quedan - 1} después de este` : 'Es el último'}
      </Text>
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    wrap: { gap: spacing.md },
    progress: { gap: spacing.xs },
    progressText: {
      ...typography.subhead,
      color: t.textSecondary,
      fontWeight: '600',
    },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.xl,
      padding: spacing.lg,
      gap: spacing.sm,
    },
    top: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    fader: {
      ...typography.display,
      color: t.text,
      fontVariant: ['tabular-nums'],
    },
    name: { ...typography.h1, color: t.text },
    quien: { ...typography.h3, color: t.textSecondary },
    medio: { ...typography.body, color: t.textSecondary },
    placas: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    next: { ...typography.caption, color: t.textMuted, textAlign: 'center' },
    done: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xl,
    },
    doneTitle: { ...typography.h2, color: t.text },
    doneSub: {
      ...typography.body,
      color: t.textSecondary,
      textAlign: 'center',
    },
  });

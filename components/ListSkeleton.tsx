import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Skeleton } from 'heroui-native';
import { themeColors } from '@/constants/colors';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';

/**
 * Carga de una lista con la FORMA de la lista, sobre su mismo fondo.
 *
 * El cantoral pintaba un spinner sobre `background` (blanco) que al terminar
 * saltaba al gris de la lista (`backgroundSunken`) y la lista aparecía de
 * golpe. Las pantallas hermanas (Contactos, Grupos, Materiales…) ya cargan con
 * `Skeleton`; esto es lo mismo para una lista de filas.
 *
 * Va dentro de un `ScrollView` con `contentInsetAdjustmentBehavior` para que en
 * iOS, con la cabecera transparente, las filas empiecen debajo de ella igual
 * que lo hará la lista de verdad.
 */
export default function ListSkeleton({
  isDark,
  rows = 8,
  rowHeight = 52,
  label = 'Cargando',
  maxWidth,
}: {
  isDark: boolean;
  /** Ancho máximo de la lista real en pantalla ancha (se centra igual). */
  maxWidth?: number;
  rows?: number;
  /** Alto de una fila real, para que el contenido no salte al llegar. */
  rowHeight?: number;
  /** Lo que anuncia el lector de pantalla mientras carga. */
  label?: string;
}) {
  const c = themeColors(isDark);
  return (
    <ScrollView
      style={{ backgroundColor: c.backgroundSunken }}
      contentContainerStyle={[
        styles.content,
        maxWidth !== undefined && {
          maxWidth,
          width: '100%',
          alignSelf: 'center',
        },
      ]}
      contentInsetAdjustmentBehavior="automatic"
      scrollEnabled={false}
    >
      {/* La forma de la lista de verdad: UNA tarjeta con filas separadas por
          una línea fina (título y autor). Con barras sueltas, al llegar los
          datos todo cambiaba de forma de golpe. */}
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={label}
        style={[styles.card, { backgroundColor: c.background }]}
      >
        {Array.from({ length: rows }, (_, i) => (
          <View
            key={i}
            style={[
              styles.row,
              { height: rowHeight },
              i < rows - 1 && {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: c.separator,
              },
            ]}
          >
            {/* Relleno explícito: el de heroui sale de una clase que en la
                web no llega y la barra se quedaba transparente. Latido suave
                en vez de barrido: el barrido se salía de la barra en web. */}
            <Skeleton
              variant="pulse"
              style={[
                styles.title,
                { width: TITLE_WIDTHS[i % 4], backgroundColor: c.separator },
              ]}
            />
            <Skeleton
              variant="pulse"
              style={[styles.subtitle, { backgroundColor: c.separator }]}
            />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

// Títulos de largo distinto: cuatro iguales parecen una tabla, no canciones.
const TITLE_WIDTHS = ['62%', '48%', '70%', '54%'] as const;

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  card: {
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  row: {
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  title: {
    height: 14,
    borderRadius: radii.xs,
  },
  subtitle: {
    width: '32%',
    height: 10,
    borderRadius: radii.xs,
  },
});

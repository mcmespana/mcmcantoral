/**
 * Tokens de la **letra para el público** (`/letra`, `screens/PublicLyricsScreen.tsx`):
 * la pantalla que abre la gente de la calle con el QR del concierto para ver
 * la letra de lo que está sonando.
 *
 * Es la misma «Escenario» de la app (tinta casi negra y la luz de una vela),
 * siempre en oscuro: se lee de noche, en la calle y a la primera. La letra va
 * más grande que en ningún otro sitio de la app (se lee con el móvil en una
 * mano, de pie y con frío), por eso tiene su propia escala aquí.
 *
 * Los colores de las luces de Navidad son SOLO decoración (la guirnalda de
 * arriba): nunca se usan para texto ni para estado.
 */
import { Palette } from '@/constants/theme';

const P = Palette.dark;

export const PublicPalette = {
  /** Fondo: negro real, como el Atril en «Escenario» (y gasta menos en OLED). */
  bg: '#000000',
  text: '#F7F3EA',
  /** Las estrofas que no se están cantando cuando quien dirige marca una. */
  textDim: 'rgba(247, 243, 234, 0.5)',
  textSecondary: P.textSecondary,
  textMuted: P.textMuted,
  accent: P.accent,
  onAccent: P.onAccent,
  accentSoft: 'rgba(255, 190, 46, 0.12)',
  live: P.live,
  liveSoft: P.liveSoft,
  card: '#14120F',
  cardBorder: 'rgba(247, 243, 234, 0.08)',
  /** Velo detrás de la píldora flotante «Volver a lo que suena». */
  pill: '#1B1915',
  /** Velo detrás de la guirnalda (la letra se funde al pasar por debajo). */
  scrim: 'rgba(0, 0, 0, 0.92)',
  /** La nieve: blanco cálido, translúcido. */
  snow: 'rgba(255, 252, 245, 0.9)',
  /** El cable de la guirnalda. */
  wire: 'rgba(120, 104, 80, 0.55)',
  /** Bombillas: ámbar de vela, rojo, verde, blanco cálido y azul hielo. */
  bulbs: ['#FFBE2E', '#FF5A4F', '#3DD68C', '#FFF1CF', '#7CC4FF'],
} as const;

/**
 * Escala de la letra. `phone` hasta `WIDE_MIN`; `wide` en tableta/escritorio
 * (y la base de lo que será la vista en diapositivas 16:9).
 */
export const PublicType = {
  phone: {
    hero: { fontSize: 34, lineHeight: 40, fontWeight: '800' as const },
    lyric: { fontSize: 23, lineHeight: 34 },
    label: { fontSize: 12, lineHeight: 16, fontWeight: '700' as const },
    meta: { fontSize: 15, lineHeight: 20 },
    nextTitle: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const },
  },
  wide: {
    hero: { fontSize: 52, lineHeight: 60, fontWeight: '800' as const },
    lyric: { fontSize: 32, lineHeight: 46 },
    label: { fontSize: 14, lineHeight: 18, fontWeight: '700' as const },
    meta: { fontSize: 18, lineHeight: 24 },
    nextTitle: { fontSize: 26, lineHeight: 32, fontWeight: '700' as const },
  },
} as const;

/** Ancho (px) desde el que se usa la escala `wide`. */
export const PUBLIC_WIDE_MIN = 700;
/** Ancho máximo de la columna de letra (se centra en pantallas anchas). */
export const PUBLIC_COLUMN_MAX = 760;

/** Tiempos de la decoración (no son de interfaz: son bucles largos). */
export const PublicFx = {
  /** Copos de nieve en pantalla (móvil / ancho). */
  flakesPhone: 34,
  flakesWide: 60,
  /** Lo que tarda un copo en caer, de más rápido a más lento (s). */
  fallMinS: 9,
  fallMaxS: 22,
  /** Alto de la guirnalda (px): la letra empieza por debajo. */
  garlandHeight: 46,
  /** Bombillas de la guirnalda por cada 100 px de ancho. */
  bulbsPer100: 2.6,
  /** Parpadeo de una bombilla (s). */
  twinkleMinS: 1.6,
  twinkleMaxS: 3.4,
  /** Tras tocar o desplazar la letra, no se lleva sola a la estrofa (ms). */
  touchHoldMs: 4000,
  /** El punto de «en directo» respira (ms por ciclo). */
  liveBreathMs: 1600,
  /** Encender / apagar la decoración (ms). */
  fadeMs: 900,
} as const;

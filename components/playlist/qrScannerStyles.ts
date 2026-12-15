/**
 * Estilos de `QrScannerModal`. Van aparte porque el escáner ya tiene bastante
 * lógica (permisos, antirrebote, animación de éxito) y la convención del
 * proyecto es no dejar crecer los archivos por encima de las 400 líneas.
 *
 * El escáner es siempre oscuro, en las dos apariencias: la cámara ocupa toda la
 * pantalla y un tema claro solo restaría contraste al marco.
 */
import { StyleSheet } from 'react-native';
import { radii } from '@/constants/uiStyles';
import { FRAME_SIZE } from './QrScanFrame';
import { Palette, TouchTarget } from '@/constants/theme';
import typography from '@/constants/typography';

/** Siempre oscuro (ver arriba): los roles del modo oscuro. */
const dark = Palette.dark;

/** Tinta del ✓ sobre el verde de éxito (el blanco no se leía). */
export const CHECK_INK = dark.background;

/** Penumbra que rodea el hueco de escaneo. */
const DIM = 'rgba(0,0,0,0.62)';

export const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },

  // --- Penumbra en cuatro paneles (arriba / fila central / abajo) ----------
  dimTop: {
    flex: 1,
    backgroundColor: DIM,
  },
  dimBottom: {
    flex: 1,
    backgroundColor: DIM,
  },
  dimRow: {
    flexDirection: 'row',
    height: FRAME_SIZE,
  },
  dimSide: {
    flex: 1,
    backgroundColor: DIM,
  },
  frameSlot: {
    width: FRAME_SIZE,
    height: FRAME_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // --- Éxito ---------------------------------------------------------------
  check: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: radii.pillFull,
    backgroundColor: dark.success,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // --- Cabecera y pie ------------------------------------------------------
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    gap: 12,
  },
  title: {
    flex: 1,
    color: '#FFFFFF',
    ...typography.title,
    fontWeight: '700',
  },
  closeBtn: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: 24,
    minHeight: 90,
    justifyContent: 'flex-end',
  },
  help: {
    color: 'rgba(255,255,255,0.85)',
    ...typography.subhead,
    fontWeight: '600',
    textAlign: 'center',
  },
  hintText: {
    color: '#FFD8D6',
    ...typography.subhead,
    fontWeight: '700',
    textAlign: 'center',
    backgroundColor: 'rgba(255,69,58,0.35)',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radii.xl,
    overflow: 'hidden',
  },
  foundText: {
    color: '#FFFFFF',
    ...typography.h2,
    fontWeight: '800',
    textAlign: 'center',
  },

  // --- Permiso denegado ----------------------------------------------------
  deniedTitle: {
    color: dark.text,
    ...typography.h3,
    fontWeight: '700',
    marginTop: 6,
    textAlign: 'center',
  },
  deniedText: {
    color: dark.textSecondary,
    ...typography.subhead,
    lineHeight: 20,
    textAlign: 'center',
  },
  deniedBtn: {
    marginTop: 10,
    minHeight: TouchTarget.min,
    justifyContent: 'center',
    paddingHorizontal: 22,
    borderRadius: radii.md,
    backgroundColor: dark.accent,
  },
  // Tinta oscura sobre el ámbar (el blanco no se leía).
  deniedBtnText: {
    ...typography.button,
    fontWeight: '700',
    color: dark.onAccent,
  },
});

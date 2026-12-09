/**
 * Esta pantalla deja girar el móvil mientras está delante (`utils/orientation.ts`).
 * Con el foco de la navegación: al abrir otra pantalla encima (el afinador,
 * Ajustes…) el móvil vuelve a vertical, y al volver, gira otra vez.
 */
import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { allowRotation } from '@/utils/orientation';

export function useAllowRotation() {
  useFocusEffect(useCallback(() => allowRotation(), []));
}

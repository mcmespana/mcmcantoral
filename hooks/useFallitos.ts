/**
 * Los fallitos del equipo técnico (`services/fallitos`): la lista en vivo y
 * las acciones.
 */
import { useMemo } from 'react';
import { useListaTecnica } from '@/hooks/useListaTecnica';
import {
  apuntar,
  borrar,
  corregir,
  marcar,
  moverDeAño,
  parseFallitos,
  type Fallito,
} from '@/services/fallitos/model';
import { watchFallitos, writeFallitos } from '@/services/fallitos/firebase';

const FUENTE = {
  nombre: 'fallitos',
  watch: watchFallitos,
  write: writeFallitos,
};

export function useFallitos() {
  const { raw, synced, by, write } = useListaTecnica(FUENTE);
  const list = useMemo(() => parseFallitos(raw), [raw]);
  const actions = useMemo(
    () => ({
      apuntar: (all: Fallito[], year: number, text: string) =>
        write(apuntar(all, year, text, { by, now: Date.now() })),
      marcar: (id: string, done: boolean) => write(marcar(id, done)),
      corregir: (id: string, text: string) => write(corregir(id, text)),
      moverDeAño: (id: string, year: number) => write(moverDeAño(id, year)),
      borrar: (id: string) => write(borrar(id)),
    }),
    [by, write],
  );
  return { list, synced, actions };
}

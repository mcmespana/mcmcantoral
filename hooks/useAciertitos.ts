/**
 * Los aciertitos del equipo técnico (`services/aciertitos`): la lista en vivo
 * y las acciones.
 */
import { useMemo } from 'react';
import { useListaTecnica } from '@/hooks/useListaTecnica';
import {
  apuntar,
  borrar,
  corregir,
  moverDeAño,
  parseAciertitos,
  type Aciertito,
} from '@/services/aciertitos/model';
import {
  watchAciertitos,
  writeAciertitos,
} from '@/services/aciertitos/firebase';

const FUENTE = {
  nombre: 'aciertitos',
  watch: watchAciertitos,
  write: writeAciertitos,
};

export function useAciertitos() {
  const { raw, synced, by, write } = useListaTecnica(FUENTE);
  const list = useMemo(() => parseAciertitos(raw), [raw]);
  const actions = useMemo(
    () => ({
      apuntar: (all: Aciertito[], year: number, text: string) =>
        write(apuntar(all, year, text, { by, now: Date.now() })),
      corregir: (id: string, text: string) => write(corregir(id, text)),
      moverDeAño: (id: string, year: number) => write(moverDeAño(id, year)),
      borrar: (id: string) => write(borrar(id)),
    }),
    [by, write],
  );
  return { list, synced, actions };
}

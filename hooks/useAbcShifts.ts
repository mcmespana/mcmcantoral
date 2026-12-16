/**
 * Las partituras **transportadas en este aparato**, por canción y partitura
 * (usuario, 16/12/2026: «si en un ensayo vemos una mal, que se pueda cambiar
 * de forma temporal más o menos rápidamente»). Se cambian con −½ / +½ en la
 * partitura en grande (`AbcViewer`) y la hoja ya la pinta así
 * (`prepareAbcHtml`), con «Tono −1» en su etiqueta para que no se olvide.
 * Para todos y para siempre, el admin la guarda en el cantoral (el mismo
 * visor, o −½ / +½ en el editor de la canción) y esto se borra.
 *
 * Por partitura con `abcScoreKeys` (su etiqueta), no por su música: si el
 * cantoral la corrige, el cambio de aquí sigue en su sitio. Estado de módulo
 * en AsyncStorage, como `useAbcFoldChoices`.
 */
import { useMemo, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { abcBlocks, abcScoreKeys, type AbcBlock } from '@/utils/abcParts';
import { wrapSemis } from '@/utils/songVoicing';

const STORAGE_KEY = '@cantoral_abc_shift_v1';

/** Canción → partitura (`abcScoreKeys`) → semitonos (nunca 0). */
type Shifts = Record<string, Record<string, number>>;

let shifts: Shifts = {};
/** Sube con cada cambio (y al terminar de leer lo guardado). */
let version = 0;
let loading = false;
const listeners = new Set<() => void>();

const notify = () => {
  version++;
  listeners.forEach((l) => l());
};

function load() {
  if (loading) return;
  loading = true;
  AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') {
        shifts = { ...(parsed as Shifts), ...shifts };
      }
    })
    .catch(() => {})
    .finally(notify);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  load();
  return () => {
    listeners.delete(listener);
  };
}

const getVersion = () => version;

/** Los semitonos de más de cada partitura de `blocks` (por posición). */
export function abcShiftsFor(
  file: string,
  blocks: readonly AbcBlock[],
): number[] {
  const song = shifts[file];
  if (!song) return blocks.map(() => 0);
  return abcScoreKeys(blocks).map((k) => song[k] ?? 0);
}

/** Deja la partitura `index` de `file` `shift` semitonos movida (0: a su tono). */
export function rememberAbcShift(
  file: string,
  blocks: readonly AbcBlock[],
  index: number,
  shift: number,
) {
  const key = abcScoreKeys(blocks)[index];
  if (!file || key === undefined) return;
  const n = wrapSemis(Math.trunc(shift));
  if ((shifts[file]?.[key] ?? 0) === n) return;
  const song = { ...shifts[file] };
  if (n) song[key] = n;
  else delete song[key];
  const next = { ...shifts };
  if (Object.keys(song).length) next[file] = song;
  else delete next[file];
  shifts = next;
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  notify();
}

/** Solo para los tests: olvidar lo leído. */
export function __resetAbcShifts() {
  shifts = {};
  version = 0;
  loading = false;
}

/** Los semitonos de más de cada partitura de `content` en este aparato. */
export function useAbcShifts(
  file: string,
  content: string | null | undefined,
): number[] {
  const v = useSyncExternalStore(subscribe, getVersion, getVersion);
  return useMemo(
    () => abcShiftsFor(file, abcBlocks(content)),
    // `v`: lo guardado ha cambiado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [file, content, v],
  );
}

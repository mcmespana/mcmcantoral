/**
 * Las partituras que cada persona despliega o pliega a mano, **por canción y
 * partitura**, guardadas en este aparato para siempre (usuario, 10/12/2026:
 * «si entro en una canción que ya tengo desplegada, la de la trompeta sí, la
 * del violín no… que se me guarde»). La hoja sale ya así: abrir la canción
 * no vuelve a maquetar nada.
 *
 * Solo se guarda lo que se aparta de lo de serie (`abcFolded` sin elegir):
 * volver a dejarla como venía la borra, y entonces vuelve a mandar el
 * instrumento.
 *
 * Estado de módulo en AsyncStorage (como `useHiddenTags`). Lo que pinta la
 * hoja se lee **al abrir la canción** (`useAbcFoldedScores`): guardar un
 * toque no vuelve a componer la hoja que se está viendo (eso sería
 * recargarla entera); ese toque ya está en la hoja.
 */
import { useMemo, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLive } from '@/contexts/LiveContext';
import { useAbcShifts } from '@/hooks/useAbcShifts';
import type { Instrumento } from '@/services/live/protocol';
import {
  abcBlocks,
  abcFolded,
  abcOwnScores,
  abcScoreKeys,
  type AbcBlock,
} from '@/utils/abcParts';

const STORAGE_KEY = '@cantoral_abc_fold_v1';

/** Canción → partitura (`abcScoreKeys`) → `true` plegada. */
type Choices = Record<string, Record<string, boolean>>;

let choices: Choices = {};
/** 0 hasta leer lo guardado; 1 después (la hoja se compone otra vez). */
let hydrated = 0;
let loading = false;
const listeners = new Set<() => void>();

function load() {
  if (loading) return;
  loading = true;
  AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') {
        // Lo que se haya tocado antes de terminar de leer, encima.
        choices = { ...(parsed as Choices), ...choices };
      }
    })
    .catch(() => {})
    .finally(() => {
      hydrated = 1;
      listeners.forEach((l) => l());
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  load();
  return () => {
    listeners.delete(listener);
  };
}

const getHydrated = () => hydrated;

/** Lo elegido a mano en `file` (`undefined` si nada). */
export function abcFoldChoicesFor(
  file: string,
): Readonly<Record<string, boolean>> | undefined {
  return choices[file];
}

/**
 * Guarda que la partitura `index` de `file` queda `folded`. Si eso es lo de
 * serie para `mine`, se borra (vuelve a mandar el instrumento).
 */
export function rememberAbcFold(
  file: string,
  blocks: readonly AbcBlock[],
  mine: readonly Instrumento[],
  index: number,
  folded: boolean,
) {
  const key = abcScoreKeys(blocks)[index];
  if (!file || key === undefined) return;
  const byDefault = abcFolded(blocks, mine).includes(index);
  const song = { ...choices[file] };
  if (folded === byDefault) delete song[key];
  else song[key] = folded;
  const next = { ...choices };
  if (Object.keys(song).length) next[file] = song;
  else delete next[file];
  choices = next;
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}

/** Solo para los tests: olvidar lo leído. */
export function __resetAbcFoldChoices() {
  choices = {};
  hydrated = 0;
  loading = false;
}

/**
 * Lo que toca para las partituras: tus instrumentos (lo que tocas y las
 * «Partituras abiertas»).
 */
export function useScoreInstruments(): readonly Instrumento[] {
  const { prefs } = useLive();
  const extra = prefs.scoreInst;
  return useMemo(
    () =>
      extra?.length ? [...new Set([...prefs.inst, ...extra])] : prefs.inst,
    [prefs.inst, extra],
  );
}

/**
 * Las partituras de `content` que salen plegadas para quien mira, con lo
 * que eligió a mano en `file`. Se calcula al abrir la canción (o al cambiar
 * de instrumento, o al terminar de leer lo guardado), no a cada toque.
 */
export function useAbcFoldedScores(
  file: string,
  content: string | null | undefined,
): number[] {
  const mine = useScoreInstruments();
  const ready = useSyncExternalStore(subscribe, getHydrated, getHydrated);
  return useMemo(
    () =>
      abcFolded(abcBlocks(content), mine, ready ? choices[file] : undefined),
    [file, content, mine, ready],
  );
}

/**
 * Lo que la hoja necesita de las partituras de `content` (para
 * `useSongProcessor`): las plegadas (`useAbcFoldedScores`), las tuyas
 * (`abcOwnScores`: plegadas, con los botones grandes; las demás, discretos)
 * y lo transportado en este aparato (`hooks/useAbcShifts.ts`).
 */
export function useAbcSheetScores(
  file: string,
  content: string | null | undefined,
): { abcFolded: number[]; abcOwn: number[]; abcShift: number[] } {
  const abcFolded = useAbcFoldedScores(file, content);
  const mine = useScoreInstruments();
  const abcOwn = useMemo(
    () => abcOwnScores(abcBlocks(content), mine),
    [content, mine],
  );
  const abcShift = useAbcShifts(file, content);
  return useMemo(
    () => ({ abcFolded, abcOwn, abcShift }),
    [abcFolded, abcOwn, abcShift],
  );
}

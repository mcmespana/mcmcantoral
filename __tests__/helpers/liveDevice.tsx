/**
 * Un «aparato» para los tests del directo: los proveedores de verdad (ajustes,
 * modo coro y directo) sobre la base de datos de mentira (`rtdbFake.ts`).
 * Quien lo use tiene que ir con temporizadores falsos.
 */
import React, { type ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettingsProvider } from '@/contexts/AppSettingsContext';
import {
  ChoirSessionProvider,
  useChoirSession,
} from '@/contexts/ChoirSessionContext';
import { LiveProvider, useLive } from '@/contexts/LiveContext';
import type { Repertorio } from '@/services/repertorios';

export const KEY = 'coro-prueba-4f2a';
export const PIN = '1234';

export const cancion = (filename: string, extra: object = {}) => ({
  category: 'navidad',
  filename,
  title: filename.replace('.cho', ''),
  ...extra,
});

export const repertorio = (files: string[]): Repertorio =>
  ({
    id: 'rep-1',
    name: 'Ensayo',
    updatedAt: 1,
    items: files.map((f) => cancion(f)),
  }) as Repertorio;

/** Lo que publica la pantalla de la canción de quien dirige. */
export const suena = (filename: string, extra: object = {}) => ({
  filename,
  transpose: 0,
  title: filename.replace('.cho', ''),
  content: `[C]Letra de ${filename}`,
  firebaseCategory: 'navidad',
  ...extra,
});

/** Deja pasar `ms` y todo lo que haya pendiente. */
export const pasa = (ms = 0) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

export interface AparatoOptions {
  nombre?: string;
  /** La sesión guardada de antes (la app se ha vuelto a abrir). */
  guardada?: { mode: 'master' | 'slave'; code: string; owner?: boolean };
  /** Lo que se monta dentro (p. ej. el puente de la wifi). */
  dentro?: ReactNode;
}

const montados: (() => Promise<unknown>)[] = [];

/** Desmonta los aparatos que queden (llamarlo en `afterEach`). */
export async function apagaTodos(): Promise<void> {
  while (montados.length) await montados.pop()?.();
}

export async function aparato(id: string, o: AparatoOptions = {}) {
  await AsyncStorage.setItem('@mcm_device_id', id);
  await AsyncStorage.setItem(
    '@app_settings',
    JSON.stringify({ choirName: o.nombre ?? '' }),
  );
  if (o.guardada) {
    await AsyncStorage.setItem(
      '@mcm_choir_session_v1',
      JSON.stringify(o.guardada),
    );
  } else {
    await AsyncStorage.removeItem('@mcm_choir_session_v1');
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AppSettingsProvider>
      <ChoirSessionProvider>
        <LiveProvider>
          {o.dentro}
          {children}
        </LiveProvider>
      </ChoirSessionProvider>
    </AppSettingsProvider>
  );
  const hook = await renderHook(
    () => ({ live: useLive(), choir: useChoirSession() }),
    { wrapper },
  );
  let vivo = true;
  const apaga = async () => {
    if (!vivo) return;
    vivo = false;
    await hook.unmount();
  };
  montados.push(apaga);
  await pasa();
  type Now = typeof hook.result.current;
  return {
    get live() {
      return hook.result.current.live;
    },
    get choir() {
      return hook.result.current.choir;
    },
    /** Hace algo en el aparato y deja que llegue a todos. */
    async haz<T>(fn: (now: Now) => T | Promise<T>): Promise<T> {
      let out: T;
      await act(async () => {
        out = await fn(hook.result.current);
        await jest.advanceTimersByTimeAsync(0);
      });
      return out!;
    },
    apaga,
  };
}
export type Aparato = Awaited<ReturnType<typeof aparato>>;

/** Abre un directo por la nube en `KEY`. */
export const abre = (
  a: Aparato,
  files: string[],
  extra: Partial<Parameters<Aparato['live']['start']>[0]> = {},
) =>
  a.haz(({ live }) =>
    live.start({
      code: KEY,
      repertorio: repertorio(files),
      pin: PIN,
      transports: ['cloud'],
      ...extra,
    }),
  );

export const sigue = (a: Aparato, key = KEY) =>
  a.haz(({ choir }) => choir.joinAsSlave(key));

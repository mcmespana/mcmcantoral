/**
 * Administración sin usuarios (`docs/planes/fork-cantoral/06-administracion.md`,
 * D-09): «una especie de contraseña y ya».
 *
 *  1. Al arrancar, el dispositivo entra **en silencio** con Firebase Auth
 *     anónimo: un `uid` estable por instalación, sin pantalla ni correo.
 *  2. «Soy administrador» manda el código a la función `claimCantoralAdmin`
 *     (`functions/`, codebase `cantoral`), que lo compara en el servidor con
 *     su huella y, si vale, escribe `users/<uid>/isAdmin = true`.
 *  3. La app solo LEE `users/<uid>/isAdmin`; el NAS del cantoral mira esa
 *     misma marca con el pase de Firebase, como en MCM App.
 *
 * El código nunca se compara ni se guarda en el móvil. Lo que sí se guarda es
 * lo último que dijo el servidor (`REMEMBER_KEY`): sin conexión, quien
 * administra sigue viendo «Editar canción», y si el permiso ha caducado (el
 * código del evento vale hasta el día siguiente) se le vuelve a pedir el
 * código en vez de que el botón desaparezca sin decir nada (22/12/2026).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  onAuthStateChanged,
  signInAnonymously,
  type User,
} from 'firebase/auth';
import { getDatabase, onValue, ref } from 'firebase/database';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { getFirebaseAuth } from '@/utils/firebaseAuth';
import { logger } from '@/utils/logger';

/** Región de la función (la misma que en `functions/index.js`). */
export const ADMIN_FUNCTION_REGION = 'europe-west1';

export interface AdminState {
  uid: string | null;
  isAdmin: boolean;
  /**
   * Lo fue en este aparato y ya no (el código ha caducado): los botones siguen
   * a la vista y piden el código otra vez.
   */
  lapsed: boolean;
  /** Aún no se sabe (arrancando o leyendo la marca). */
  loading: boolean;
}

const REMEMBER_KEY = '@cantoral_admin_v1';
/** Lo último que dijo el servidor en este aparato. */
interface Remembered {
  uid: string;
  isAdmin: boolean;
}

export type ClaimResult =
  | { ok: true }
  | {
      ok: false;
      reason: 'bad-code' | 'too-many' | 'offline' | 'not-ready' | 'error';
    };

/**
 * Traduce el error de Firebase a un motivo que se pueda explicar. «not-ready»
 * es el servidor sin montar: la función sin desplegar (`not-found`) o el
 * inicio de sesión anónimo sin activar en la consola (`functions/README.md`).
 */
export function claimErrorReason(
  e: unknown,
): Exclude<ClaimResult, { ok: true }>['reason'] {
  const msg = String((e as { code?: string })?.code ?? e);
  if (msg.includes('resource-exhausted')) return 'too-many';
  if (
    msg.includes('unavailable') ||
    msg.includes('network') ||
    msg.includes('deadline-exceeded')
  ) {
    return 'offline';
  }
  if (
    msg.includes('not-found') ||
    msg.includes('unauthenticated') ||
    msg.includes('operation-not-allowed') ||
    msg.includes('admin-restricted-operation')
  ) {
    return 'not-ready';
  }
  return 'error';
}

type Listener = () => void;

/**
 * El estado de admin de este dispositivo (uno para toda la app): escucha la
 * sesión anónima y la marca `users/<uid>/isAdmin`.
 */
export class AdminStore {
  private state: AdminState = {
    uid: null,
    isAdmin: false,
    lapsed: false,
    loading: true,
  };
  /** Lo guardado en el aparato: si lo hay, alguna vez ha sido admin aquí. */
  private known: Remembered | null = null;
  /** Lo que ha contestado el servidor para el `uid` de ahora. */
  private answer: boolean | null = null;
  private listeners = new Set<Listener>();
  private started = false;
  private unsubFlag: (() => void) | null = null;

  getState = (): AdminState => this.state;

  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l);
    this.start();
    return () => {
      this.listeners.delete(l);
    };
  };

  private set(patch: Partial<AdminState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  /** Engancha la sesión anónima (idempotente; sin red no pasa nada). */
  start(): void {
    if (this.started) return;
    this.started = true;
    void this.recall();
    let auth: ReturnType<typeof getFirebaseAuth>;
    try {
      auth = getFirebaseAuth();
    } catch (e) {
      logger.warn('[admin] sin Firebase', e);
      this.set({ loading: false });
      return;
    }
    onAuthStateChanged(auth, (user: User | null) => this.onUser(user));
    if (!auth.currentUser) {
      signInAnonymously(auth).catch((e) => {
        // Sin red al arrancar: se reintenta solo en el siguiente arranque, y
        // nadie lo necesita para cantar.
        logger.warn('[admin] inicio anónimo', e);
        this.set({ loading: false });
      });
    }
  }

  /** Lo que se sabía de la otra vez, mientras contesta el servidor. */
  private async recall() {
    try {
      const raw = await AsyncStorage.getItem(REMEMBER_KEY);
      this.known ??= raw ? (JSON.parse(raw) as Remembered) : null;
    } catch (e) {
      logger.warn('[admin] leer lo guardado', e);
    }
    this.settle();
  }

  /** Manda el servidor; hasta que conteste (o sin red), lo último que dijo. */
  private settle(patch: Partial<AdminState> = {}) {
    const uid = patch.uid !== undefined ? patch.uid : this.state.uid;
    const { known, answer } = this;
    const isAdmin = answer ?? (!!known?.isAdmin && !!uid && known.uid === uid);
    if (uid && answer !== null && (answer || known)) {
      if (known?.uid !== uid || known.isAdmin !== answer) {
        this.known = { uid, isAdmin: answer };
        AsyncStorage.setItem(REMEMBER_KEY, JSON.stringify(this.known)).catch(
          (e) => logger.warn('[admin] guardar', e),
        );
      }
    }
    this.set({ ...patch, isAdmin, lapsed: !isAdmin && !!this.known });
  }

  private onUser(user: User | null) {
    this.unsubFlag?.();
    this.unsubFlag = null;
    this.answer = null;
    if (!user) {
      this.settle({ uid: null });
      return;
    }
    this.settle({ uid: user.uid, loading: true });
    try {
      this.unsubFlag = onValue(
        ref(getDatabase(getFirebaseApp()), `users/${user.uid}/isAdmin`),
        (snap) => {
          this.answer = snap.val() === true;
          this.settle({ loading: false });
        },
        // Un fallo no es un «no»: se queda lo que se sabía (lo que se escribe
        // lo vuelve a comprobar el servidor).
        (e) => {
          logger.warn('[admin] la marca', e);
          this.settle({ loading: false });
        },
      );
    } catch (e) {
      logger.warn('[admin] leer la marca', e);
      this.settle({ loading: false });
    }
  }

  /** «Soy administrador»: el servidor comprueba el código. */
  async claim(code: string): Promise<ClaimResult> {
    const clean = code.trim();
    if (!clean) return { ok: false, reason: 'bad-code' };
    this.start();
    try {
      const auth = getFirebaseAuth();
      if (!auth.currentUser) await signInAnonymously(auth);
      const call = httpsCallable<
        { code: string },
        { ok: boolean; reason?: string; expiresAt?: number | null }
      >(
        getFunctions(getFirebaseApp(), ADMIN_FUNCTION_REGION),
        'claimCantoralAdmin',
      );
      const res = await call({ code: clean });
      if (res.data?.ok) return { ok: true };
      return {
        ok: false,
        reason: res.data?.reason === 'too-many' ? 'too-many' : 'bad-code',
      };
    } catch (e) {
      logger.warn('[admin] reclamar', e);
      return { ok: false, reason: claimErrorReason(e) };
    }
  }
}

export const adminStore = new AdminStore();

/**
 * Quien pone bien el código para dirigir el evento también puede editar
 * canciones (usuario, 05/12/2026), hasta el día siguiente al del evento: lo
 * decide el servidor (`functions/logic.js`). En segundo plano y sin avisar
 * de nada: si no hay red o la función aún no está, no pasa nada.
 */
export function claimAdminWithEventCode(code: string): void {
  if (adminStore.getState().isAdmin) return;
  void adminStore.claim(code).catch(() => undefined);
}

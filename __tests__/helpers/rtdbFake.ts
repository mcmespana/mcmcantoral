/**
 * Una Realtime Database de mentira pero con ÁRBOL, para los tests del directo:
 * lo que escribe un aparato lo reciben los que escuchan, como en la de verdad.
 * El mock de `__mocks__/firebase.ts` contesta a lecturas sueltas; aquí hace
 * falta que `set`/`update`/`remove`/`runTransaction` muevan los `onValue`.
 *
 * Imita lo que más muerde del SDK: escribir `undefined` o una clave con
 * `.#$[]` lanza, `null` borra, y un nodo sin hijos deja de existir.
 * No es un test (no acaba en `.test`): lo usan `liveContext*.test.tsx` y
 * `liveCloud.test.ts`.
 */
import * as database from 'firebase/database';

type Json = unknown;
type Tree = Record<string, Json>;
interface Listener {
  path: string;
  cb: (snap: { exists: () => boolean; val: () => Json }) => void;
  last: string;
}
export interface Write {
  op: 'set' | 'update' | 'remove' | 'transaction';
  path: string;
}

const isTree = (v: Json): v is Tree =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const parts = (path: string) => path.split('/').filter(Boolean);

function assertWritable(value: Json, path: string): void {
  if (value === undefined) {
    throw new Error(`RTDB: undefined en ${path}`);
  }
  if (!value || typeof value !== 'object') return;
  for (const [k, v] of Object.entries(value)) {
    if (/[.#$[\]/]/.test(k) || !k) throw new Error(`RTDB: clave «${k}»`);
    assertWritable(v, `${path}/${k}`);
  }
}

export class FakeRtdb {
  private root: Tree = {};
  private listeners = new Set<Listener>();
  private disconnects = new Set<string>();
  /** Las rutas concretas que se han escrito, en orden. */
  writes: Write[] = [];
  /** Con `true`, las escrituras no contestan nunca (sin internet). */
  offline = false;
  /** Si devuelve un error, esa escritura falla con él. */
  failWrite: ((path: string) => Error | null) | null = null;

  value(path: string): Json {
    let node: Json = this.root;
    for (const p of parts(path)) {
      if (!node || typeof node !== 'object') return null;
      node = (node as Tree)[p];
    }
    return node === undefined ? null : JSON.parse(JSON.stringify(node));
  }

  /** Cuántos siguen escuchando `path` o algo de dentro. */
  listening(path = ''): number {
    return [...this.listeners].filter((l) => l.path.startsWith(path)).length;
  }

  /** Escribe como si fuera OTRO aparato (no queda en `writes`). */
  put(path: string, value: Json): void {
    this.assign(path, value);
    this.emit();
  }

  /** Lo que hace el servidor al perder la conexión con este aparato. */
  dropConnection(): void {
    for (const p of this.disconnects) this.assign(p, null);
    this.disconnects.clear();
    this.emit();
  }

  private assign(path: string, value: Json): void {
    const keys = parts(path);
    const last = keys.pop() as string;
    const trail: [Tree, string][] = [];
    let node = this.root;
    for (const k of keys) {
      if (!isTree(node[k])) {
        if (value === null) return;
        node[k] = {};
      }
      trail.push([node, k]);
      node = node[k] as Tree;
    }
    const clean = this.prune(JSON.parse(JSON.stringify(value)));
    if (clean === null) delete node[last];
    else node[last] = clean;
    for (const [parent, k] of trail.reverse()) {
      if (Object.keys(parent[k] as Tree).length === 0) delete parent[k];
    }
  }

  /** RTDB no guarda `null` ni objetos o listas vacíos. */
  private prune(value: Json): Json {
    if (!value || typeof value !== 'object') return value;
    const entries = Object.entries(value)
      .map(([k, v]) => [k, this.prune(v)] as const)
      .filter(([, v]) => v !== null);
    if (!entries.length) return null;
    return Array.isArray(value)
      ? entries.map(([, v]) => v)
      : Object.fromEntries(entries);
  }

  private emit(): void {
    for (const l of [...this.listeners]) {
      const v = this.value(l.path);
      const text = JSON.stringify(v);
      if (text === l.last || !this.listeners.has(l)) continue;
      l.last = text;
      l.cb(this.snap(v));
    }
  }

  private snap(v: Json) {
    return { exists: () => v !== null, val: () => v };
  }

  private write(op: Write['op'], entries: [string, Json][]): Promise<void> {
    for (const [p, v] of entries) assertWritable(v, p);
    if (this.offline) return new Promise(() => {});
    for (const [p] of entries) {
      const e = this.failWrite?.(p);
      if (e) return Promise.reject(e);
    }
    for (const [p, v] of entries) {
      this.writes.push({ op, path: p });
      this.assign(p, v);
    }
    this.emit();
    return Promise.resolve();
  }

  /** Enchufa los mocks de `firebase/database` a este árbol. */
  install(): void {
    type Ref = { path: string };
    const mocks = { ...database } as unknown as Record<string, jest.Mock>;
    const mock = (name: keyof typeof database) => mocks[name];
    mock('get').mockImplementation(async (r: Ref) =>
      this.snap(this.value(r.path)),
    );
    mock('set').mockImplementation((r: Ref, v: Json) =>
      this.write('set', [[r.path, v]]),
    );
    mock('remove').mockImplementation((r: Ref) =>
      this.write('remove', [[r.path, null]]),
    );
    mock('update').mockImplementation((r: Ref, patch: Tree) =>
      this.write(
        'update',
        Object.entries(patch).map(([k, v]) => [`${r.path}/${k}`, v]),
      ),
    );
    mock('runTransaction').mockImplementation(
      async (r: Ref, apply: (cur: Json) => Json) => {
        if (this.offline) return new Promise(() => {});
        const next = apply(this.value(r.path));
        const committed = next !== undefined;
        if (committed) await this.write('transaction', [[r.path, next]]);
        return { committed, snapshot: this.snap(this.value(r.path)) };
      },
    );
    mock('onValue').mockImplementation((r: Ref, cb: Listener['cb']) => {
      const l: Listener = { path: r.path, cb, last: '' };
      this.listeners.add(l);
      if (!this.offline) {
        void Promise.resolve().then(() => {
          if (!this.listeners.has(l) || l.last) return;
          const v = this.value(l.path);
          l.last = JSON.stringify(v);
          cb(this.snap(v));
        });
      }
      return () => this.listeners.delete(l);
    });
    mock('onDisconnect').mockImplementation((r: Ref) => ({
      remove: async () => {
        this.disconnects.add(r.path);
      },
      cancel: async () => {
        this.disconnects.delete(r.path);
      },
    }));
  }
}

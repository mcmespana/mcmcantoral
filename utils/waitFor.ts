/**
 * Lo que devuelva `get` en cuanto no sea `null` (mirando cada `everyMs`), o
 * `null` si se acaba el tiempo. P. ej. el directo de la wifi del coro, que
 * aparece al poco de empezar a buscar (`EventLeadSheet`).
 */
export function waitFor<T>(
  get: () => T | null,
  ms: number,
  everyMs = 250,
): Promise<T | null> {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const tick = () => {
      const v = get();
      if (v !== null || Date.now() - t0 >= ms) resolve(v);
      else setTimeout(tick, everyMs);
    };
    tick();
  });
}

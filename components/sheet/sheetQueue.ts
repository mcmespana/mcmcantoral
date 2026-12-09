/**
 * Turno de las hojas nativas (`NativeSheet`): **una cada vez**.
 *
 * En iOS la hoja del sistema (SwiftUI `sheet`) no puede presentarse mientras
 * otra hoja hermana está en pantalla o yéndose: UIKit lo rechaza en silencio y
 * la segunda no sale nunca. Es justo el caso de «cierra esta hoja y abre
 * aquella» (el menú del toque largo → «Un apunte», la lista de apuntes → un
 * apunte…), que con el `Modal` hecho a mano se tapaba con temporizadores.
 *
 * Aquí cada hoja pide turno al abrirse y lo devuelve cuando el sistema
 * confirma que se ha ido del todo (`onDismiss`). Quien llega con la anterior
 * todavía en pantalla espera y se abre en cuanto aquella termina.
 *
 * Una hoja declarada DENTRO del contenido de otra no pide turno: se presenta
 * encima de ella, como manda iOS (ver `NativeSheetNesting`).
 */

export type SheetTurn = {
  /** Devolver el turno (la hoja se ha ido del todo, o ya no quiere abrirse). */
  release: () => void;
};

export function createSheetQueue() {
  let holder: number | null = null;
  const waiting: { id: number; grant: () => void }[] = [];
  let nextId = 1;

  const advance = () => {
    if (holder !== null) return;
    const next = waiting.shift();
    if (!next) return;
    holder = next.id;
    next.grant();
  };

  return {
    /**
     * Pide turno. `grant` se llama (ya, o cuando quede libre) con el turno
     * concedido. Devuelve con qué soltarlo; soltar antes de que llegue el
     * turno saca la petición de la cola.
     */
    request(grant: () => void): SheetTurn {
      const id = nextId++;
      waiting.push({ id, grant });
      advance();
      let released = false;
      return {
        release: () => {
          if (released) return;
          released = true;
          if (holder === id) {
            holder = null;
            advance();
            return;
          }
          const i = waiting.findIndex((w) => w.id === id);
          if (i >= 0) waiting.splice(i, 1);
        },
      };
    },
    /** Para los tests: ¿hay alguna hoja con el turno? */
    busy: () => holder !== null,
  };
}

/** La cola de toda la app (las hojas hermanas de cualquier pantalla). */
export const sheetQueue = createSheetQueue();

/**
 * Mantiene el catálogo offline al día sin que nadie haga nada
 * (`02-datos-offline.md` §3.3):
 *  - al arrancar lee lo guardado (o la semilla) y, tras el primer pintado,
 *    mira la nube;
 *  - al volver a primer plano vuelve a mirar, como mucho cada 15 min;
 *  - con la app delante, escucha en Firebase cuál es la última versión: lo que
 *    alguien guarda (una partitura para las trompetas) llega a todos al momento;
 *  - en cuanto hay conexión, salen los cambios de canciones que se quedaron en
 *    este móvil;
 *  - si llega algo nuevo, un aviso discreto: «Cantoral actualizado · 3
 *    canciones nuevas». También durante un directo (D-21): no se congela.
 *
 * No pinta nada.
 */
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { catalogStore, watchRemoteSongs } from '@/services/catalog';
import { flushOutboxWhenOnline } from '@/services/songEditorService';
import { describeDiff } from '@/services/catalog/logic';
import { useToast } from '@/contexts/AppToastContext';
import { useCatalogState } from '@/hooks/useCatalog';

/** `quiet`: sin el aviso de «Cantoral actualizado» (la letra para el público). */
export default function CatalogUpdater({ quiet = false }: { quiet?: boolean }) {
  const { toast } = useToast();
  const state = useCatalogState();
  const shownDiff = useRef<unknown>(null);

  useEffect(() => {
    void catalogStore.init();
    // Tras el primer pintado: la nube nunca retrasa ver el cantoral. Y
    // entonces se empieza a escuchar (en segundo plano no: el sistema
    // congela la app igual).
    let unwatch: (() => void) | null = null;
    const start = () => {
      const stops = [watchRemoteSongs(), flushOutboxWhenOnline()];
      return () => stops.forEach((stop) => stop());
    };
    const timer = setTimeout(() => {
      void catalogStore.refresh();
      if (AppState.currentState !== 'background') unwatch ??= start();
    }, 800);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        void catalogStore.refresh();
        unwatch ??= start();
      } else if (next === 'background') {
        unwatch?.();
        unwatch = null;
      }
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
      unwatch?.();
    };
  }, []);

  // Aviso discreto cuando se aplica un cantoral nuevo (no en el arranque).
  const diff = state.lastDiff;
  useEffect(() => {
    if (!diff || shownDiff.current === diff) return;
    shownDiff.current = diff;
    if (quiet) return;
    if (!diff.added.length && !diff.changed.length) return;
    toast.show({ label: describeDiff(diff) });
  }, [diff, toast, quiet]);

  return null;
}

/**
 * Adonde llegan los enlaces de playlists (`/playlist?p=`, `?coro=`, `?d=`) y
 * de directos (`/coro?c=`): trae lo que piden y se quita de en medio, dejando
 * abierta la playlist (`15-flujos-playlists-y-directo.md` §4). Sin enlace
 * —un marcador viejo de «Tu selección»— lleva a la playlist en la que estabas.
 */
import React, { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import EmptyState from '@/components/ui/EmptyState';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { useImportList } from '@/hooks/useImportList';
import { useListVocab } from '@/hooks/useListVocab';
import { useRepertorios } from '@/hooks/useRepertorios';
import { useTheme } from '@/hooks/useTheme';
import {
  fetchLiveChoirSession,
  isSessionKey,
} from '@/services/choirSessionService';
import { cantoralHref } from '@/utils/cantoralRoutes';
import { isChoirId } from '@/utils/choirIds';
import { h } from '@/utils/haptics';
import { isValidCode } from '@/utils/playlistCodes';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';

const text = (x: unknown) => (typeof x === 'string' && x ? x : undefined);

export default function PlaylistLinkScreen() {
  const t = useTheme();
  const v = useListVocab();
  const params = useLocalSearchParams<Record<string, string>>();
  const reps = useRepertorios();
  const choir = useChoirSession();
  const bring = useImportList();
  const { data } = useCatalogSongs({ raw: true });
  const [error, setError] = useState<string | null>(null);
  /** El enlace que ya se ha abierto (puede llegar otro con esta delante). */
  const started = useRef<string | null>(null);

  const code = text(params.p) ?? text(params.code);
  const offline = text(params.d);
  const coro = text(params.coro);
  const live = text(params.c);
  const link = [code, offline, coro, live].join('|');

  const open = (id: string) =>
    router.replace(cantoralHref('Repertorio', { id }) as never);

  const run = async () => {
    setError(null);
    try {
      if (offline) return open(bring.offline(offline).id);
      if (code && isValidCode(code)) return open((await bring.code(code)).id);
      if (coro && isChoirId(coro)) return open((await bring.latest(coro)).id);
      if (live && isSessionKey(live)) {
        if (!(await fetchLiveChoirSession(live)))
          throw new Error('Ese directo aún no ha empezado, o ya ha terminado.');
        await choir.joinAsSlave(live);
        h.success();
        return router.replace(cantoralHref('Categories') as never);
      }
      if (offline || code || coro || live)
        throw new Error('Este enlace no es de una playlist ni de un directo.');
      const mine = reps.playlistId;
      router.replace(
        cantoralHref(
          mine ? 'Repertorio' : 'Repertorios',
          mine ? { id: mine } : undefined,
        ) as never,
      );
    } catch (e) {
      h.error();
      setError(bring.explain(e));
    }
  };

  // Una vez, cuando ya se han leído las playlists de aquí (y, para el enlace
  // sin conexión, el cantoral: trae números, no archivos).
  const ready = reps.ready && (!offline || !!data);
  const begin = useEffectEvent(() => {
    if (started.current === link) return;
    started.current = link;
    void run();
  });
  useEffect(() => {
    if (ready) begin();
  }, [ready, link]);

  return (
    <View style={[styles.container, { backgroundColor: t.background }]}>
      {error ? (
        <EmptyState
          icon="link-off"
          title={live ? 'No hay directo' : `No se ha podido abrir`}
          subtitle={error}
          actionLabel="Probar otra vez"
          onAction={() => void run()}
        />
      ) : (
        <>
          <ActivityIndicator size="large" color={t.accentText} />
          <Text style={[styles.text, { color: t.textSecondary }]}>
            {live ? 'Entrando en el directo…' : `Abriendo ${v.theOne}…`}
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  text: { ...typography.subhead },
});

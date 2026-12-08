/**
 * `/letra?c=<clave>` (o `?coro=<id>`): la letra de lo que suena, para el
 * público del concierto. Sin clave, sigue al directo del evento configurado
 * (`songs/cantoralConfig` → `event.liveKey`), así que el QR de un cartel
 * impreso vale siempre. Ver `screens/PublicLyricsScreen.tsx`.
 */
import { useLocalSearchParams } from 'expo-router';
import PublicLyricsScreen from '@/screens/PublicLyricsScreen';
import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import { resolvePublicKey } from '@/services/live/publicView';

export default function PublicLyricsRoute() {
  const params = useLocalSearchParams<{
    c?: string;
    coro?: string;
    code?: string;
  }>();
  const config = useCantoralConfig();
  const key = resolvePublicKey(params, config.event?.liveKey);
  return <PublicLyricsScreen liveKey={key} />;
}

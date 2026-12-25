import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { useSettings } from '@/contexts/SettingsContext';
import { cantoralHref } from '@/utils/cantoralRoutes';
import type { SongRouteParams } from '@/utils/songNavList';

/**
 * Puente de enlaces: la «Pantalla completa» se fundió con «Solo la letra»
 * (25/12/2026). Un enlace viejo abre la canción en ese modo.
 */
export default function PantallaCompleta() {
  const {
    transpose: _t,
    capoOverride: _c,
    ...params
  } = useLocalSearchParams<
    SongRouteParams & { transpose?: string; capoOverride?: string }
  >();
  const { settings, setSettings, isLoadingSettings } = useSettings();
  // Con los ajustes ya leídos: antes, la lectura pisaría el cambio.
  useEffect(() => {
    if (!isLoadingSettings) setSettings({ readerMode: true });
  }, [isLoadingSettings, setSettings]);
  if (!settings.readerMode) return null;
  return <Redirect href={cantoralHref('SongDetail', params) as never} />;
}

import SongFullscreenScreen from '@/screens/SongFullscreenScreen';
import { useAllowRotation } from '@/hooks/useAllowRotation';

/** Dentro de una canción el móvil también gira (`utils/orientation.ts`). */
export default function PantallaCompleta() {
  useAllowRotation();
  return <SongFullscreenScreen />;
}

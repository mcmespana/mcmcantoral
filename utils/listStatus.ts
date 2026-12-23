/**
 * La línea de debajo del título de una playlist: dónde está y si está al día
 * (`15-flujos-playlists-y-directo.md`, C6 y A1). No hay botón de guardar en
 * ningún sitio, así que se dice siempre qué ha pasado con lo que se cambia.
 *
 * Lógica pura. Tests: `__tests__/listStatus.test.ts`.
 */
import {
  cloudState,
  isSong,
  type Repertorio,
  type SyncPhase,
} from '@/services/repertorios';

export interface StatusLine {
  icon:
    | 'check'
    | 'cloud-done'
    | 'cloud-upload'
    | 'cloud-off'
    | 'cloud-download'
    | 'error-outline'
    | 'edit';
  text: string;
  /** Hay que hacer algo (o saberlo). */
  warn?: boolean;
}

/** «Coro X» o «el código 1234». */
const placeOf = (link: NonNullable<Repertorio['link']>) =>
  link.choirName ?? link.choirId ?? `el código ${link.code}`;

/** Con el coro (o un código). */
export function cloudStatus(rep: Repertorio, phase?: SyncPhase): StatusLine {
  const { link } = rep;
  if (!link)
    return {
      icon: 'check',
      text:
        phase === 'busy'
          ? 'Subiendo…'
          : phase === 'offline'
            ? 'Sin conexión: no se ha podido subir'
            : phase === 'error'
              ? 'No se ha podido subir'
              : 'Se guarda sola en este dispositivo',
      ...(phase === 'offline' || phase === 'error' ? { warn: true } : {}),
    };
  const where = placeOf(link);
  if (phase === 'conflict')
    return {
      icon: 'error-outline',
      text: `La han cambiado en ${where}`,
      warn: true,
    };
  if (phase === 'busy') return { icon: 'cloud-upload', text: 'Subiendo…' };
  const state = cloudState(rep);
  if (state === 'synced')
    return link.owned
      ? { icon: 'cloud-done', text: `En ${where} · al día` }
      : { icon: 'cloud-download', text: `Traída de ${where}` };
  if (state === 'push') {
    if (phase === 'offline')
      return { icon: 'cloud-off', text: 'Sin conexión: subirá sola' };
    if (phase === 'error')
      return {
        icon: 'cloud-off',
        text: 'No se ha podido subir: se reintenta sola',
        warn: true,
      };
    return { icon: 'cloud-upload', text: 'Subiendo…' };
  }
  if (link.owned && rep.items.some(isSong))
    return { icon: 'edit', text: `En ${where}, con cambios sin subir` };
  return link.owned
    ? { icon: 'cloud-off', text: `Vacía. En ${where} sigue la de antes` }
    : {
        icon: 'cloud-download',
        text: `Traída de ${where}, con cambios tuyos`,
      };
}

/** Con el evento, si está puesta en uno. `pending`: lo de aquí no es lo publicado. */
export function eventStatus(
  rep: Repertorio,
  phase: SyncPhase | undefined,
  { pending, isAdmin }: { pending: boolean; isAdmin: boolean },
): StatusLine | null {
  const { published } = rep;
  if (!published) return null;
  const where = [published.eventTitle, published.year]
    .filter(Boolean)
    .join(' ');
  if (phase === 'busy') return { icon: 'cloud-upload', text: 'Publicando…' };
  if (!pending) return { icon: 'cloud-done', text: `En ${where} · al día` };
  if (!isAdmin)
    return {
      icon: 'error-outline',
      text: `En ${where}, sin tus últimos cambios: hace falta el código de administrador`,
      warn: true,
    };
  if (phase === 'offline')
    return { icon: 'cloud-off', text: 'Sin conexión: se publicará sola' };
  if (phase === 'error')
    return {
      icon: 'cloud-off',
      text: 'No se ha podido publicar: se reintenta sola',
      warn: true,
    };
  return { icon: 'cloud-upload', text: 'Publicando…' };
}

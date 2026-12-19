import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * El hueco que deja la hoja para la capa del directo (flota sobre la letra):
 * `[espacio, alDecirSuAlto]`. Ignora cambios de 1 px.
 *
 * En páginas, el hueco solo crece mientras dura la canción: cada cambio de
 * hueco vuelve a maquetar la canción entera (más de un segundo en un iPad
 * 6/7), y cada aviso que aparece y se va lo cambiaba dos veces. En un
 * directo largo el iPad se quedaba maquetando y no pasaba de página
 * (19/12/2026). Al cambiar de canción (`songKey`) vuelve al alto de verdad.
 */
export function useLiveSpace(
  songKey: string,
): [number, (height: number, paged: boolean) => void] {
  const [space, setSpace] = useState(0);
  // El último alto que dijo la capa, aunque no se haya aplicado.
  const lastHeight = useRef(0);
  useEffect(() => {
    setSpace(lastHeight.current);
  }, [songKey]);
  const onHeight = useCallback((height: number, paged: boolean) => {
    lastHeight.current = height;
    setSpace((prev) =>
      Math.abs(prev - height) <= 1 || (paged && height < prev) ? prev : height,
    );
  }, []);
  return [space, onHeight];
}

# Warnings de ESLint — cero, y así se queda

> Estado en MCM Cantoral: **0 errores y 0 warnings en todo el repo**
> (`npx eslint .`, 9/12/2026, antes de la primera build de producción). Ya no
> hay «techo» ni lista de warnings tolerados: el que aparece es nuevo y se
> arregla en el mismo cambio.

## Cómo comprobarlo

```bash
npm run lint      # expo lint (app/ y components/) + formato con oxfmt
npx eslint .      # TODO el repo: hooks/, screens/, services/, tests, docs/…
```

El hook de pre-commit (`lint-staged`) pasa ESLint con `--max-warnings=0` a los
ficheros que se suben: un warning nuevo no llega ni a commitearse.

## Reglas de la casa

- **No se silencia nada con `eslint-disable`.** O se arregla de verdad o no
  entra. (Los pocos `eslint-disable` que quedan en el código son anteriores y
  están justificados en su línea.)
- **`max-lines` (1000)**: un fichero que se pasa se parte por piezas con
  sentido (tipos y funciones puras, estilos, subcomponentes, hooks), sin
  cambiar lo que hace. Ejemplo: `screens/SongListScreen.tsx` →
  `screens/song-list/songListData.ts` + `screens/song-list/styles.ts`.

## Cómo se arregla cada aviso del React Compiler

El React Compiler está activado (`experiments.reactCompiler: true` en
`app.json`) y su plugin (`react-hooks/*`) está en `warn`. Patrones resueltos:

- **`refs` — «ref al último callback»**: no se escribe el ref durante el
  render; se actualiza en un efecto de layout, que corre antes de cualquier
  evento:

  ```tsx
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });
  ```

- **`purity` — `Date.now()` al pintar**: la hora se toma una vez al montar,
  `const [now] = useState(Date.now);`.
- **`set-state-in-effect`**: la carga que empieza con un `setLoading(true)` no
  se llama en el cuerpo del efecto; se encadena a una promesa
  (`Promise.resolve().then(load)`) o se mueve al manejador del evento.
- **`immutability` — «variable usada antes de declararse»**: se reordenan las
  declaraciones para que lo usado esté arriba.
- **`refs` leídos al pintar** (p. ej. una función `renderX()`
  que llama a algo que toca un ref): se pasa ese dato a estado
  (`ChoirSheet`: la acción pendiente al cerrar).

## Historial

- **2026-12-09** — A cero en todo el repo para la build candidata a primera
  versión de producción: los refs de `useAutoScroller`, `useEscapeToClose`,
  `useIncomingPlaylist` y `useKeyboardShortcut`; `SungDots`; imports de los
  tests; los scripts del icono en `docs/` con su entorno de Node; y
  `SelectedSongsScreen` y `SongListScreen` partidas por debajo de 1000 líneas.
- **2026-11-22** — 12 warnings en `npm run lint` (techo de entonces).
- **2026-08-15** (MCM App) — 111 → 51, arreglados de verdad sin silenciar:
  `useAnimatedValue`, `PanResponder` en un `useMemo`, `exhaustive-deps` reales
  e imports muertos.

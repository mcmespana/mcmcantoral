# 15 · Playlists, repertorios y directo: qué se quiere hacer y cómo se llega

> Auditoría del 23/12/2026, tras el «Conciertito Diputación» (22/12). Manda
> sobre `12` (§4, §6 y §8) y sobre `COROS.md` donde digan otra cosa.

## 1. Lo que falló y por qué

| Lo que se vio                                          | La causa                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Quien sigue ve `17.noche_de_paz.cho` en vez del título | Las canciones metidas con «+», importadas o convertidas en repertorio viajaban **sin título**, y quien las pintaba usaba el nombre del archivo. Pasaba en 15 sitios.                                                                                                                                               |
| Quitas Superestrella y vuelve                          | (a) Al abrir un repertorio de evento, `activate` volvía a poner **todas** las canciones publicadas encima de tu copia, cada vez. (b) Ordenar o quitar en la Lista del Atril solo cambiaba la pantalla y el directo: la lista guardada no se enteraba. (c) Lo cambiado en «Editar» no llegaba al directo en marcha. |
| «Hacía cosas y se me perdían»                          | Había **cuatro copias** de la misma lista (la guardada, la del Atril, la del directo, la publicada en el evento o en el coro) y ninguna mandaba sobre las demás. Para llevar un cambio de una a otra había que acordarse de un botón distinto en cada caso.                                                        |
| Menús enormes y de la app antigua                      | Dos pantallas para la misma playlist: la nueva (`RepertorioScreen`) para verla y la heredada de MCM App (`SelectedSongsScreen`, 16 opciones en 7 grupos, más una hoja del coro de 5 pasos) para editarla.                                                                                                          |
| Importar se confundía con subir                        | El icono del coro de la cabecera **importaba** la última playlist al tocarlo, sin preguntar.                                                                                                                                                                                                                       |
| «Editar canción» desaparece del «⋯»                    | El permiso que da el código **del evento** caduca al día siguiente de ese evento (así se decidió el 05/12) y el botón se esconde sin decir nada. Además el permiso no se recordaba: sin red al abrir, tampoco salía. Y si la canción venía de una lista sin categoría, tampoco.                                    |
| Mucha gente sigue viendo los acordes                   | «¿Cantas o tocas?» solo se pregunta en la bienvenida, y se salta. Quien entra por el QR del evento no vuelve a verla nunca.                                                                                                                                                                                        |

## 2. Quién hace qué (historias)

Un **usuario** es cualquiera con la app. **Dirigir** no es un permiso: lo hace
quien abre un directo. **Administrador** es quien ha puesto el código en
Ajustes.

### Preparar una playlist

| #   | Como usuario quiero…                             | Para…                     | Camino                                                                          |
| --- | ------------------------------------------------ | ------------------------- | ------------------------------------------------------------------------------- |
| P1  | crear una playlist en un momento                 | la misa del domingo       | Inicio → **＋** → Nueva playlist → nombre. Se abre vacía con «Añadir canciones» |
| P2  | meter varias canciones seguidas, buscándolas     | no entrar y salir         | En la playlist → **Añadir canciones** → buscar → ＋ ＋ ＋ → Listo               |
| P3  | meter una canción mientras paseo por el cantoral | apuntarla sobre la marcha | El **＋** de cada canción (va a la playlist «En uso»)                           |
| P4  | quitar, ordenar y renombrar                      | dejarla lista             | En la playlist → **Editar** → ✕ / arrastrar / tocar el título → **Listo**       |
| P5  | que se guarde sola                               | no perder nada            | Siempre. No hay botón de guardar en ningún sitio                                |
| P6  | rellenarla con los cantos del domingo            | no empezar de cero        | Playlist vacía → **Cantos del domingo**, o «⋯»                                  |
| P7  | verla por momentos de la misa                    | saber qué falta           | **Editar** → **Ordenar por momentos** (en Navidad no sale)                      |
| P8  | duplicarla, vaciarla o borrarla                  | reutilizarla              | «⋯»; vaciarla, en **Editar**                                                    |

### Compartirla

| #   | Como usuario quiero…                       | Para…                   | Camino                                                                                                                     |
| --- | ------------------------------------------ | ----------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| C1  | subirla a mi coro                          | que la tengan todos     | Playlist → **Compartir** → **Subir a \<mi coro\>**. Desde ahí, los cambios **suben solos**                                 |
| C2  | mandarla a alguien ahora                   | que la abra en su móvil | **Compartir** → **Enlace y QR**, o **Enviar mensaje** (títulos y tonos en texto)                                           |
| C3  | tenerla en papel                           | ensayar sin móvil       | **Compartir** → **PDF**                                                                                                    |
| C4  | pasarla sin internet                       | un sitio sin cobertura  | **Compartir** → **Enlace y QR** → «Sin conexión», o **Archivo**                                                            |
| C5  | traerme la de mi coro o la de otra persona | usarla                  | Playlists → **Traer** → la lista del coro, un código, un QR o un archivo. **Entra como playlist nueva**: la mía no se toca |
| C6  | saber si está al día                       | fiarme                  | Una línea bajo el título: «En Coro X · al día», «Subiendo…», «Sin conexión: subirá sola», «La han cambiado en el coro»     |

### Cantar y dirigir

| #   | Quiero…                                                | Camino                                                                                                                |
| --- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| D1  | pasar canciones yo solo                                | Playlist → **Empezar**                                                                                                |
| D2  | que me sigan                                           | Playlist → **Dirigir** (un toque más: «Empezar directo»)                                                              |
| D3  | cambiar la lista mientras canto o dirijo               | Lista del Atril → ＋, ✕, ↑↓. **Se guarda en la playlist, llega a quien sigue y sigue así al cerrar y volver a abrir** |
| D4  | cambiarla desde la pantalla de la playlist, en directo | Playlist → **Editar**. Igual que D3                                                                                   |
| D5  | probar algo sin tocar la buena                         | Lista del Atril → **Guardar una copia**, o «⋯» → Duplicar                                                             |
| D6  | seguir un directo                                      | La tarjeta de Inicio, el QR o **＋ → Unirme a un directo**                                                            |
| D7  | ver qué viene, con su título                           | Lista del Atril. Nunca sale el nombre de un archivo                                                                   |
| D8  | cantar sin acordes                                     | La primera vez que sigues un directo, dos botones: **Solo canto** / **Toco**. Un toque y no vuelve a salir            |

### Administrar

| #   | Como administrador quiero…                   | Camino                                                                                                                     |
| --- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| A1  | poner mi playlist como repertorio del evento | Playlist → **Compartir** → **Poner en \<evento\>**. Desde ahí, los cambios **se publican solos**                           |
| A2  | cambiar un repertorio del evento             | Abrirlo → **Editar**. En el aparato que lo publicó, sale a todos. En otro, se queda ahí hasta tocar **Guardar para todos** |
| A3  | deshacer lo mío y volver al publicado        | **Volver al publicado**, bajo el estado, o «⋯»                                                                             |
| A4  | quitarlo del evento                          | «⋯» → **Quitar del evento**                                                                                                |
| A5  | corregir una canción                         | Canción → «⋯» → **Editar canción**. Si el permiso ha caducado, el botón sigue ahí y pide el código                         |

## 3. Las reglas (las que evitan que vuelva a pasar)

1. **Una lista, una verdad.** La guardada en el aparato manda. El Atril, el
   directo, el coro y el evento la copian; nunca al revés, salvo cuando
   alguien la cambia de verdad en otro aparato.
2. **Se guarda sola.** Ningún «Guardar», «Subir los cambios» ni «Actualizar»
   para lo que ya es tuyo y ya está compartido. Solo se pregunta cuando lo tuyo
   pisaría lo de otra persona.
3. **Un repertorio de evento se puede tocar.** Tu copia recuerda qué había
   publicado cuando la tocaste (`base`). Si el publicado no cambia, tu copia no
   se toca. Si cambia, entra **solo lo que cambió**
   (`mergeItems`, `services/repertorios/merge.ts`).
4. **Traer es siempre una playlist nueva**, y nunca pasa sin pedirlo.
5. **Un título es un título**: `songTitle()` (`utils/songTitle.ts`). Ninguna
   pantalla escribe `?? filename` (`__tests__/songTitle.test.ts` lo vigila).
6. **Un permiso que se pierde se dice.** No se esconde el botón.
7. **Mientras algo sube, la lista se puede tocar.** Lo que tarda (subir,
   publicar, mirar la nube) no escribe con lo que leyó al empezar:
   - soltar una lista del coro o del evento es siempre `listSync.release`,
     nunca `link: null` a mano (lo que estuviera subiendo la volvería a
     enganchar y la siguiente lista pisaría la de todos);
   - lo publicado desde aquí se ve aquí **antes** de estar en la nube: no es un
     cambio de otra persona (`listSync.unconfirmed`);
   - un código es de una sola playlist de este aparato.
8. **La lista del Atril puede ser más corta** que la guardada: no enseña las
   canciones que ese aparato no tiene en su cantoral. Nunca se manda ni se
   guarda como si fuera la entera (`components/song-detail/useAtrilEdits.ts`).
9. **Deshacer quita solo ese cambio** (`undoItems`): lo de después se queda.

## 4. Las pantallas

- **Una sola pantalla de playlist** (`RepertorioScreen`) para ver, editar,
  compartir y empezar. Arriba, el nombre, el estado y tres botones: **Añadir ·
  Editar · Compartir**. Abajo, la barra: **Empezar · Dirigir · ⋯** (al editar,
  Añadir canciones · **Listo**). Mantener pulsada una canción también edita.
- **Las tarjetas** de Inicio y del evento cuentan lo de **tu** versión
  (`useRepertorios().working`), no lo publicado.
- **Compartir** (`components/playlist/ShareSheet.tsx`): una hoja, lo del coro
  arriba.
- **Traer** (`components/playlist/ImportSheet.tsx`): una hoja, la lista de tu
  coro a la vista y el código debajo.
- **Añadir canciones** (`components/playlist/AddSongsSheet.tsx`): buscador que
  no se cierra con cada canción.
- Fuera: `SelectedSongsScreen`, su «⋯» de 16 opciones, la hoja del coro de 5
  pasos y sus diálogos. `/cancionero/seleccion` y los enlaces de siempre
  (`/playlist?p=`, `?coro=`, `?d=`, `/coro?c=`) siguen valiendo: los recibe
  `screens/PlaylistLinkScreen.tsx`.

## 5. Cómo está hecho

| Qué                                        | Dónde                                                                         |
| ------------------------------------------ | ----------------------------------------------------------------------------- |
| Copia de un repertorio de evento, mezcla   | `services/repertorios/eventCopy.ts`, `merge.ts`                               |
| Sube y publica sola                        | `services/repertorios/sync.ts` (`listSync`), `components/RepertoriosSync.tsx` |
| Lo que dice la línea de estado             | `utils/listStatus.ts`                                                         |
| Quitar, mover, añadir, ordenar, vaciar     | `hooks/useListEditor.ts`                                                      |
| Editar desde el Atril, también dirigiendo  | `components/song-detail/useAtrilEdits.ts`, `hooks/useStoredList.ts`           |
| Poner en el evento, «Guardar para todos»   | `hooks/useEventPlace.ts`                                                      |
| Traer (código, coro, QR, enlace o archivo) | `hooks/useImportList.ts`                                                      |
| Mensaje, enlaces y archivo `.mcm`          | `utils/listShare.ts`, `utils/listFiles.ts`                                    |

Los casos en los que una lista se podía perder o pisar, uno a uno:
`__tests__/repertoriosNoSePierde.test.ts`, `repertoriosSyncEvento.test.tsx`,
`atrilEdits.test.tsx` y `liveListSync.test.tsx`.

**«Guardar para todos»** en un repertorio del cantoral: la app no escribe en
`songs/packs`, así que su versión va a `choirs/<coro>/repertorios/<id del
pack>` con `over` = la huella del publicado que tapa. Si el cantoral lo publica
de nuevo, la huella ya no coincide y **manda el cantoral**. Las versiones
anteriores de la app no lo entienden: siguen viendo el del cantoral.

## 6. Lo que se queda para una segunda fase

- **El permiso del evento caduca** al día siguiente (decisión del 05/12). Para
  quien edita a menudo, lo suyo es el código de administrador, que no caduca.
  Si se quiere que el del evento dure más, es `eventGrantExpiry` en
  `functions/logic.js` y hay que desplegar la función.
- **Historial de versiones** de una lista («como estaba ayer»).
- **Dos personas editando a la vez** la misma playlist del coro: hoy se avisa y
  se elige una; mezclarlas canción a canción sería el paso siguiente.

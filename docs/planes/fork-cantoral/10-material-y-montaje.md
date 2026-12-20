# 10 · Material y montaje (equipo técnico)

> **✅ Primera versión hecha el 5/12/2026** (idea del 4/12, repasada con el
> usuario el 5/12). Lo de abajo (§1-§8) era la pensada de diseño y sigue
> valiendo como especificación; lo decidido y dónde vive cada cosa, en §0.

## 0. Cómo quedó (5/12/2026)

**Decisiones del usuario (5/12):**

- Vive **dentro de MCM Cantoral**, en un sitio discreto pero a mano:
  **Ajustes → «Equipo técnico»**, con la contraseña **«cocos»** (se recuerda
  en el móvil; se cambia sin publicar versión con `techKeyHash` en
  `songs/cantoralConfig/data`, ver `utils/accessKeys.ts`).
- Nodo nuevo en Firebase **`montajes`** («donde veas mejor»):
  `montajes/lista/<id>` (el índice: título, fecha, sitio, archivado y lo que
  lleva hecho) y `montajes/datos/<id>` (material, marcas, equipos, tareas,
  enlaces y notas). La regla es de `mcmapp` (`mcm-app/database.rules.json`).
- **No se pide nombre al entrar**: las marcas llevan las iniciales del
  nombre del coro de Ajustes, si lo hay. Los equipos los configura
  cualquiera («estas 10 personas son técnicas y van aquí»).
- **Todo se saca en PDF** para mandarlo por WhatsApp: «Todo el montaje»,
  «Lo que falta» (o «Lo que no ha vuelto»), «Lista de material» con
  casillas y «Equipos y tareas»; y el material en CSV.
- **Fotos del material**: ahora no; anotado en `TODO.md` como «muy
  interesante, hacer».

**Dónde está:**

| Qué                                                                                                              | Dónde                                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Modelo puro (estados, recuentos, CSV, duplicar, personas, fechas)                                                | `services/montaje/model.ts` (`__tests__/montajeModel.test.ts`)                                                                |
| Almacén sin red (copia en disco, cola de cambios, una escritura multi-ruta, gana el último por hora de la marca) | `services/montaje/store.ts` (`__tests__/montajeStore.test.ts`)                                                                |
| Firebase                                                                                                         | `services/montaje/firebase.ts` (único fichero que toca `montajes`; `firebaseNodesGuard`)                                      |
| Informes PDF (HTML A4)                                                                                           | `services/montaje/report.ts` (`__tests__/montajeReport.test.ts`) + `utils/montajeShare.ts`                                    |
| Llaves sencillas («cocos», «coco»)                                                                               | `utils/accessKeys.ts`, `hooks/useAccessKeys.ts` (`__tests__/accessKeys.test.ts`)                                              |
| Pantallas                                                                                                        | `screens/MontajesScreen.tsx` (lista), `screens/MontajeScreen.tsx` (Material · Equipos · Panel · Docs) y `components/montaje/` |

**Ojo al tocarlo:** las pantallas leen el almacén con `useMontajeRead`
(`hooks/useMontajes.ts`), nunca `montajeStore.montaje(id)` a pelo en el
render: el React Compiler lo memoriza por `id` y la pantalla no se entera de
los cambios (pasó: el montaje recién creado se quedaba cargando). Lo vigila
`__tests__/montajeReads.test.ts`.

**Fallitos (18/12/2026):** lo que salió mal cada año, en
`tecnica/fallitos/<id>` (`services/fallitos/model.ts`, pantalla
`screens/FallitosScreen.tsx`, entrada al final de la portada técnica). Se
marcan como arreglados y lo que sigue pendiente se pasa al año siguiente.

**Aciertitos (20/12/2026):** el hermano alegre de los fallitos: lo que salió
bien cada año, en `tecnica/aciertitos/<id>` (`services/aciertitos/model.ts`,
pantalla `screens/AciertitosScreen.tsx`, piezas en `components/aciertitos/`,
entrada debajo de «Fallitos» en la portada técnica). Sin «arreglado»: cada uno
lleva una pegatina (emoji sorteado al apuntarlo) y la pantalla es cutre a
posta —caritas que hacen gracias, emojis flotando— y suelta una fiesta al
apuntar uno (`services/aciertitos/party.ts`, `h.party`).

**La fase es de todos:** cambiar de montaje a desmontaje se confirma («cambia
para todo el equipo»). A la vuelta solo se recoge lo que se llevó.

## 1. Qué es

Una sección para unas pocas personas del equipo técnico: **cada evento
(«bolo») lleva todo lo necesario para montarlo y desmontarlo**. Que dé gusto
tenerlo todo ahí: grande, claro y rápido de usar con el móvil en una mano y
un cable en la otra.

Un evento (p. ej. «Villancicos Solidarios 2026», «Samuel …») lleva:

1. **Material**: qué se lleva, cuántas unidades y **dónde está** (salón de
   actos, iglesia, almacén…), agrupado por sitio.
2. **Equipos**: subequipos (Escenario, Front of house, Luces…), cada uno con
   sus **personas**, sus **funciones** (fijas para ese tipo de evento) y sus
   **tareas** de **montaje** y de **desmontaje** (dos fases distintas).
3. **Documentación**: rider, mapa de conexiones o direcciones (enlace a un
   documento o PDF de Drive, o a una carpeta) y **notas** («ojo con…»).
4. **Panel en tiempo real**: cuánto falta a cada equipo y a cada zona.

Se archiva todo: el año que viene se **duplica** «Villancicos 2026» como
«Villancicos 2027» y se cambia lo que haga falta.

## 2. Acceso

- Entrada discreta (p. ej. en Ajustes, abajo: «Equipo técnico») con una
  **contraseña compartida sencilla** (p. ej. «Cocos»). No es seguridad de
  verdad (va en la app) y no hace falta: solo que no la abra cualquiera por
  error. Se recuerda en el móvil una vez puesta.
- La contraseña se puede cambiar desde `songs/cantoralConfig`.

## 3. Material (la lista de coger y de recoger)

**Datos por elemento**: nombre, unidades, sitio (grupo), categoría (con
icono y color: audio, luces, cables, vídeo, escenario…), nota opcional.

**Estados por elemento y fase** (ida = coger, vuelta = recoger):
`pendiente · cogido · no se lleva (a posta) · no lo encuentro`, con nota
rápida opcional y unidades parciales («3 de 4»).

**Pantalla de coger (la importante)**:

- Agrupado por **sitio**; cada grupo con su barra de progreso («Iglesia
  7/12») y plegable.
- Fila grande (≥ 56 pt, como el directo): icono de categoría, nombre,
  unidades bien visibles y un **check enorme a la derecha**. Un toque =
  cogido (háptica). Lo cogido baja de tono y se va al final del grupo (o se
  oculta con un filtro «solo lo que falta»).
- **Toque largo** o deslizar → las otras opciones: «No se lleva», «No lo
  encuentro», «Cogí 3 de 4», nota rápida (dictado del teclado). Nada de
  formularios.
- **En bloque**: «Marcar todo el grupo», o seleccionar varias y marcar.
  Por grupo (sitio), por categoría o todo.
- «**Añadir algo que también he cogido**» al final de cada grupo: una línea
  de texto y listo (queda marcado como extra para el año siguiente).
- Arriba, un resumen fijo: «Faltan 14 · 2 no encontrados · 1 no se lleva».
  Lo de «no lo encuentro» se ve siempre destacado: es lo que hay que
  resolver.
- **Recogida**: la misma pantalla en fase «vuelta», con lo que se llevó
  (no lo que no se llevó). Al acabar, «qué no ha vuelto».
- **Tiempo real**: varios móviles a la vez; se ve quién marcó qué (iniciales
  pequeñas) para no ir dos a por lo mismo. Funciona sin red y sincroniza al
  volver (como el catálogo).

**Importar**: un **CSV** (columnas: sitio, categoría, nombre, unidades,
nota) desde la app (Archivos / compartir) o desde el panel de admin. Se
guarda como lista de un evento; o se **reutiliza** la de otro evento.
Ediciones sencillas en la app (añadir, cambiar unidades, mover de sitio,
quitar); las gordas, desde el CSV o el panel.

## 4. Equipos, funciones y tareas

- Un **equipo** = grupo de personas con una función («Escenario: 4
  personas»). No es «una persona = un rol»: el rol es del equipo, y lo
  pueden llevar una o varias personas.
- **Funciones** del equipo: texto fijo que se hereda al duplicar el evento.
- **Personas**: se cambian cada vez; al escribir dos letras se
  **autocompletan** con las de eventos anteriores. Una persona puede estar
  en más de un equipo.
- **Tareas** por equipo y fase (montaje / desmontaje): «Montar tarima»,
  «Conectar la mesa al rack del escenario (habla con FOH)». Check grande,
  quién la hizo, nota. Se pueden añadir sobre la marcha. Una tarea puede
  mencionar a otro equipo («con Escenario»).
- Vista «**Mi equipo**»: al entrar, si estás en un equipo, se abre en lo
  tuyo.

## 5. Panel (dashboard)

- Una tarjeta por equipo con su **porcentaje** grande y un color de estado
  (va bien / va justo / le falta mucho), y una por material («Material 85 %,
  2 sin encontrar»). Tocar = ir al detalle.
- En tiempo real y legible a un metro (para el responsable de montaje con
  el móvil o un iPad apoyado).
- Fase actual arriba: Montaje / Desmontaje.

## 6. Documentación y notas del evento

- Enlaces: rider, mapa de conexiones, carpeta de Drive, PDFs… (título +
  enlace; se abren fuera).
- Notas sueltas del evento («el cuadro eléctrico está detrás del altar»).

## 7. Diseño (según `design.md`)

- Escenario oscuro y ámbar: el ámbar = el check y lo que falta por hacer.
  Iconos de categoría con color propio **solo como icono**, no como fondo
  (el rojo sigue reservado a «en directo»; para «no lo encuentro» usar
  `danger` con icono, no un fondo rojo).
- Todo ≥ 56 pt: se usa de pie, con prisas y guantes.
- Una pila, barra inferior: **Material · Equipos · Panel · Docs**.
- Antes de diseñar en serio: pasada con las skills de diseño (maqueta
  primero, como en `03-diseno-y-flujos.md`).

## 8. Datos (decidir antes de empezar)

- Hoy el fork **solo puede escribir** en `songs/fallitos`,
  `songs/solicitudes`, `choirSessions`, `choirs` y `playlistShares`
  (`firebaseNodesGuard`). Esto necesita un **nodo nuevo** (p. ej.
  `montajes/<evento>`) con su regla **en `mcmapp`** (dueño de las reglas) y
  su línea en el guardarraíl.
- Offline primero: copia local y cola de cambios (cada check es un cambio
  pequeño con su hora; si dos chocan, gana el último).
- Panel de admin del cantoral: importar/exportar CSV, archivo de eventos y
  duplicar.

## 9. Preguntas abiertas (contestadas el 5/12)

- ¿Dónde vive? **Dentro de MCM Cantoral**, en Ajustes, con contraseña.
- ¿Hace falta saber _quién_ eres? **No**: iniciales del nombre del coro.
- ¿Fotos del material o de cómo se conecta algo? **Ahora no**; anotado en
  `TODO.md` («muy interesante, hacer»).
- Pendiente para otra vuelta: el panel de admin del cantoral (importar,
  exportar y archivar desde el ordenador). En la app ya se importa y exporta
  el CSV.

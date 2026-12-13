# 13 · Inventario del equipo técnico

> **Plan del 13/12/2026.** Evoluciona el área técnica (`10-material-y-montaje.md`)
> hacia un **inventario de verdad**, como el de una empresa de alquiler de
> sonido: todo el material, dónde vive, en qué caja va, de quién es, cómo
> está y por qué montajes ha pasado. Los montajes siguen (son la parte que ya
> gustaba) y pasan a **pedir material del inventario**.
>
> Estado de cada fase en §8. Investigación de partida (Rentman, Current RMS,
> Flex, Shelf, Sortly, itemit, Snipe-IT…), resumida en §2.

## 1. Lo que pidió el usuario (13/12)

- Dos partes: **el inventario general** y **cada evento** con el material
  que se coge. El evento ya está bien; el inventario es lo nuevo.
- **Dar de alta tiene que ser rapidísimo**: la primera vez es una matada.
  Una vez dados de alta los espacios, ya no se tocan.
- **Lugares** con estancias: Iglesia (bajo coro, coro, interior del bajo
  coro, sala bajo las escaleras…) y Salón de actos (cabina, escenario,
  almacén técnico, truss frontal y lateral…). **Código de colores** por
  zona.
- **Contenedores con nombre**: flight case «Ricky» (todo el cableado),
  «Hannah», el de la mesa, la bolsa de regletas, la de alimentación, la
  maleta de micros, la funda de los pies de micro.
- **Propiedad**: casi todo es del colegio; algo puede estar allí pero ser de
  una persona.
- **Ficha**: nombre (lo esencial: «Cable XLR»), y si se quiere más: marca,
  modelo, color, longitud, conectores de cada extremo (incluso raros), año
  de compra, enlaces (Thomann, manual), foto.
- **Códigos**: van a comprar etiquetas con código de barras para cables;
  quizá QR propios exportados en hoja de pegatinas.
- **Estados**: nuevo, usado, falla, pendiente de probar, pendiente de
  retirar; una lista de lo averiado para un día de pruebas.
- **Historial** de eventos de cada cosa.
- **Filtros por todo**, ágiles, con colores e iconos.
- **Preparar un evento**: la lista desde casa; allí se coge de más, se
  añade lo visto, se da de alta o no; material **alquilado**, **de casa de
  alguien** o **prestado** solo para ese evento.
- **Revisar y ordenar** por zonas: localizado, limpio, cintas bien, en su
  sitio; marcar si está, no está o se ha ido a otro sitio.
- **Montaje permanente** (nombre por buscar): el coro se monta en octubre y
  se queda hasta junio; el contenido cambia con el tiempo (3 micros, luego
  4); se activa y desactiva por fechas. Sirve para saber dónde está cada
  cosa («Ricky está ahora en el coro»).
- **Alta con IA** desde un pedido de Thomann (hay créditos en Claude
  Platform).
- **Móvil primero**, muy cómodo; **escritorio web cuidadísimo en una
  segunda vuelta** (que no parezca una app de móvil estirada).
- Los datos de ahora son de prueba: se puede rehacer el modelo.
- **Reglas de Firebase desactivadas por ahora** (usuario, 13/12): se puede
  usar el nodo que haga falta; las reglas se pasan luego a `mcmapp` (§9).

## 2. Lo que hacen las empresas de alquiler (y lo que cogemos)

| Concepto del sector                                                                                                                               | Aquí                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Modelo / producto** frente a **unidad**: todos separan la ficha (marca, modelo, foto) de las unidades físicas                                   | **Ficha** + **piezas**                                                                                               |
| **Serializado** (cada unidad con su código) frente a **bulk** (solo cantidad): cables y regletas por cantidad; micros, mesa y altavoces uno a uno | Pieza **individual** o **lote** (`qty`). A diferencia de Shelf o Booqable, un lote **se puede separar** al etiquetar |
| **Contenedor temporal** (flight case que se vacía) / **permanente** (rack)                                                                        | Una pieza con `caja`: su contenido hereda dónde está. Mover «Ricky» mueve lo de dentro                               |
| **Kit** (lo que va junto, lógico)                                                                                                                 | No hace falta aparte: una **plantilla** es duplicar un montaje o una instalación                                     |
| **Árbol de ubicaciones** (depots, almacenes)                                                                                                      | **Lugares** en árbol con color                                                                                       |
| **Pull sheet** / hoja de carga; salida y vuelta (check-out / check-in)                                                                            | La lista del **montaje**: ida (coger) y vuelta (recoger), como ya está                                               |
| **Subalquiler** (suma stock solo durante el evento)                                                                                               | Línea del montaje con **origen**: alquilado, prestado, de casa de alguien                                            |
| **Cuarentena** / reparación / baja; **inspecciones** periódicas (PAT)                                                                             | **Estados** de la pieza + «Día de pruebas»; revisión con fecha                                                       |
| **Auditoría** por ubicación (Shelf: «falta» solo al cerrarla; lo de otro sitio sale como «inesperado»)                                            | **Revisar** un lugar o una caja                                                                                      |
| **Instalación fija** (permanent install)                                                                                                          | **Instalación** («Coro montado»): un montaje fijo con periodos                                                       |
| Alta rápida: «Añadir N» con numeración, plantillas por categoría, alta por contenedor, escanear un código nuevo = crear (Sortly, Shelf, itemit)   | **Alta en ráfaga** (§5.3)                                                                                            |
| Etiquetas de cable: **Code128** correlativo en vinilo envolvente; QR o DataMatrix en cajas                                                        | El código es **texto libre**; se lee cualquiera con `expo-camera` (también en web); QR propios en PDF                |

Nadie trata el «material personal de un socio»: aquí es un **dueño** en la
pieza, con filtro y aviso de «devolver a X».

## 3. Decisiones

| #    | Decisión                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I-01 | **Se queda en Firebase RTDB**, en un **nodo propio `tecnica/`** (inventario y montajes juntos: una sola regla que pasar a `mcmapp`). Por qué: son pocos datos (1.000 piezas ≈ 0,5 MB), el sistema sin red y en tiempo real ya está hecho y probado, es el mismo proyecto y la misma sesión, y filtrar **todo en el móvil** es lo más rápido que hay. Supabase o Firestore solo compensarían con miles de piezas o informes SQL; para leerlo desde fuera, CSV/JSON y la API REST de RTDB. |
| I-02 | **Ficha + piezas.** La ficha es «qué es» (SM58, XLR 10 m); la pieza es «cada cosa física» o un **lote** de iguales en el mismo sitio («XLR 10 m ×24 en Ricky»). Una ficha con una sola pieza se ve y se edita como una sola cosa: el usuario no ve dos niveles si no los necesita.                                                                                                                                                                                                       |
| I-03 | **Dónde vive / dónde está.** Cada pieza vive en un **lugar** o **dentro de otra pieza** (caja). Dónde está _ahora_ sale de ahí, de las **salidas** (montajes e instalaciones en curso) y de la última **revisión** («vista en otro sitio»).                                                                                                                                                                                                                                              |
| I-04 | **Dueño**: sin dueño = del colegio (la organización). Si no, una persona o empresa de la lista `duenos`.                                                                                                                                                                                                                                                                                                                                                                                 |
| I-05 | **Estados**: Nuevo · Bien · Por probar · Averiado · En reparación · Por retirar · Retirado (oculto). «No aparece» no es un estado: es lo que deja una revisión (`visto.ok = false`).                                                                                                                                                                                                                                                                                                     |
| I-06 | **«Instalación»** (nombre del sector: _permanent install_) para el «montaje permanente»: «Coro montado», «Salón: equipo fijo». Es un montaje de tipo **fijo**: sin fases de evento, con **periodos** de activo (oct-jun, enero…) y su contenido cambia con historial.                                                                                                                                                                                                                    |
| I-07 | **Los montajes piden del inventario por ficha × cantidad** («SM58 ×4»); qué pieza concreta, solo si se escanea. Las cajas van como pieza (con todo lo de dentro). Lo de fuera (alquilado, prestado, de casa) va como línea con **origen**, y se puede dar de alta en el inventario o no.                                                                                                                                                                                                 |
| I-08 | **Códigos** como texto libre (sirve cualquier etiqueta comprada). QR propios `MCM-0001…` para cajas y equipos, en **PDF de pegatinas**. Escanear abre la pieza, o en contexto marca (coger, revisar, meter en caja); un código desconocido propone «asignarlo» o «dar de alta».                                                                                                                                                                                                          |
| I-09 | **Fotos propias** (identifican _esa_ unidad: la cinta de color, el golpe) en **Firebase Storage** (`tecnica/fotos/…`), 800 px + miniatura de 200 px, hechas en el móvil. Además, un **enlace de imagen de referencia** opcional. Nada de raspar Thomann (derechos y CORS; las APIs de búsqueda de imágenes de Google y Bing están cerradas).                                                                                                                                             |
| I-10 | **IA (Claude)** en una Cloud Function del codebase `cantoral` con la clave como secreto, nunca en la app: (a) **ficha desde marca y modelo** (categoría, campos, web del fabricante y manual); (b) **pedido o albarán** (PDF o foto) → **borrador** de altas que se revisan y se aceptan. La IA nunca escribe sola en el inventario.                                                                                                                                                     |
| I-11 | **Categorías, tipos y campos en código** (`services/inventario/taxonomy.ts`), con **nombre automático** («XLR M-H 10 m») y «Otro» libre para lo raro. Así el alta es tocar chips, no escribir.                                                                                                                                                                                                                                                                                           |
| I-12 | **Filtros en el cliente** sobre todo el inventario: texto sin tildes, categoría, tipo, lugar (con lo que hay dentro), estado, dueño, fuera/en casa, sin código, sin foto. Combinables y con recuentos.                                                                                                                                                                                                                                                                                   |
| I-13 | **Historial por pieza** en `tecnica/historial/<pieza>` (alta, estado, movimiento, revisión, salida y vuelta), cargado solo al abrir la pieza. El uso en montajes también sale de las salidas.                                                                                                                                                                                                                                                                                            |
| I-14 | **Revisar** un lugar o una caja: la lista de lo esperado; ✓ está · ✗ no está · ↪ está en otro sitio; lo que aparece de otro sitio sale como «no es de aquí» con «moverlo aquí». **«Falta» solo al cerrar la revisión**. Casillas de mantenimiento (limpio, cintas, probado).                                                                                                                                                                                                             |
| I-15 | **Misma puerta**: Ajustes → «Equipo técnico» con la contraseña «cocos» (`TechGate`). Las marcas con las iniciales del nombre del coro.                                                                                                                                                                                                                                                                                                                                                   |
| I-16 | **Escritorio** en su propia fase (F7): tabla con columnas, panel lateral, atajos, selección múltiple y arrastrar a cajas. Antes, en el móvil, todo nativo y perfecto.                                                                                                                                                                                                                                                                                                                    |

## 4. Modelo de datos

```
tecnica/
  inventario/                       ← un documento, se escucha entero (pequeño)
    lugares/<id>  { name, parent?, color?, order, ext?, note?, u }
    fichas/<id>   { name, cat, tipo?, marca?, modelo?, specs?, img?,
                    links?/<id> {t, url}, note?, u }
    piezas/<id>   { f, qty?, n?, alias?, code?, lugar? | dentro?, caja?,
                    dueno?, st?, anio?, note?, visto? {at, by?, ok, lugar?},
                    u }
    duenos/<id>   { name, kind: 'persona' | 'empresa', u }
    salidas/<uso> { t, k: 'evento' | 'fija', lugar?, piezas/<pieza>: qty,
                    u }             ← lo que tiene cada montaje o
                                      instalación (F4; <uso> = su id)
    revisiones/<id> { lugar? | dentro?, at, by?, fin?, u,
                      m/<pieza> { s: ok|falta|otro|aqui, lugar?, limpio?,
                                  cintas?, probado?, by?, at } }    (F5)
  historial/<pieza>/<id> { at, by?, k, txt }   ← bajo demanda (I-13)
  montajes/lista/<id>   (el índice de hoy + kind: 'evento' | 'fija',
                         activa?, periodos?)
  montajes/datos/<id>   (lo de hoy + en el material: ref {f, p?}, origen)
```

- `u` = última modificación (ms): **gana el último por entidad** (la
  misma regla de la cola de `services/montaje/store.ts`).
- **Ficha**: `cat` y `tipo` de la taxonomía; `specs` según el tipo
  (`len` m, `a`/`b` conectores, `tomas`, `pulg`, `w`, `canales`,
  `talla`…); `name` se propone solo a partir de los campos y se puede
  cambiar.
- **Pieza**: `qty` > 1 = lote (no lleva código propio). `n` = número dentro
  de la ficha (#1…#8). `lugar` **o** `dentro` (otra pieza con `caja`), nunca
  los dos; sin nada = «Sin sitio». `st` sin valor = Bien.
- **Lugar**: árbol por `parent`; el **color** (el de la cinta) se hereda
  si el hijo no tiene el suyo. `ext` = fuera del colegio («Casa de Pepe»).
- **Fotos** (F6): `tecnica/fotos/<ficha|pieza>/<id>.jpg` y `_t.jpg` en
  Storage; en la ficha o pieza, `img` (la URL).
- El código de cada pieza es único: el índice `código → pieza` se calcula en
  el cliente y el alta avisa de repetidos.
- Montajes: se mudan de `montajes/` a `tecnica/montajes/` (los de ahora
  son de prueba). El modelo y la pantalla de coger siguen igual; las líneas
  ganan `ref` y `origen` en F4.

## 5. Pantallas (móvil)

Una pila, barras abajo, nada de pestañas (`design.md`).

### 5.1 Equipo técnico (la entrada)

- Arriba, **buscar en todo** + **escanear**.
- **En curso**: el próximo montaje y las instalaciones activas.
- **Inventario** (total y por zona, con su color) y **Avisos**: averiados,
  por probar, por retirar, no aparece, de personas, sin sitio.
- **Montajes** (los de hoy) e **Instalaciones**.
- Barra: «Inventario · Montajes · Escanear · Revisar».

### 5.2 Inventario

- Buscador fijo + fila de **filtros** (chips con recuento: Lugar,
  Categoría, Estado, Dueño, Más) + **Agrupar por** lugar / categoría /
  estado.
- Fila: icono de categoría (color solo en el icono), nombre, «×24» si hay
  más de una, y debajo **dónde** (punto del color de la zona + «Salón ›
  Almacén › Ricky») y el estado si no es Bien. Lo que está en varios sitios:
  «20 en Ricky · 4 en Coro».
- Tocar = la **ficha**. Mantener = **seleccionar varias** (barra: Mover a…,
  Estado, Dueño, Al montaje…, Etiquetas, Exportar).
- Barra: «＋ Añadir · Escanear · Lugares».

### 5.3 Alta en ráfaga (lo más importante de la primera vez)

- Arriba, el **contexto pegajoso**: «Añadiendo en: Salón › Almacén técnico ›
  Ricky» (tocar para cambiarlo; se recuerda).
- **Categoría** (chips con icono) → **tipo** (chips) → **campos del tipo en
  chips** (largos 1-3-5-10-15-20 m, conectores, tomas, pulgadas…) →
  **cantidad** (− 1 +) y **«uno a uno / lote»** (por defecto el del tipo:
  cables en lote, micros uno a uno) → **Añadir**. El formulario **no se
  cierra**: se queda con los mismos valores para la siguiente («y ahora
  ×6 de 5 m»).
- Debajo, lo recién añadido con **deshacer**.
- Más campos (marca, modelo, dueño, año, nota, enlace) en «Más», plegado.
- Si coincide con una ficha que ya existe, se suma a ella (no se duplica).
- **Escanear** desde aquí: cada etiqueta nueva = una pieza con ese código.
- También: **pegar una lista** («8 SM58 / 24 XLR 10 m»), CSV, y (F6) pedido
  con IA.

### 5.4 Ficha y pieza

- Foto, nombre, marca y modelo, campos, enlaces; las **piezas** agrupadas
  por dónde están, con su número, alias, código y estado. Con una sola
  pieza, todo en una pantalla.
- Acciones de un toque: **Mover**, **Estado**, **Código**, **Duplicar ×N**,
  **Separar el lote** (para etiquetar), **Historial**.
- Si es una **caja**: lo que lleva dentro, «Meter aquí» (buscar o
  escanear) y «Revisar esta caja».

### 5.5 Lugares

- Árbol: zonas con su color y sus estancias, con recuentos; dentro, las
  cajas. Crear, renombrar, ordenar, color. Tocar = el inventario filtrado
  por ese lugar.

### 5.6 Montajes (F4) e Instalaciones (F4)

- «Añadir material» del montaje = el buscador del inventario con
  cantidades; agrupado **por dónde está ahora** para ir a cogerlo.
- Allí: «También he cogido…» busca en el inventario, o lo da de alta, o lo
  apunta suelto con **origen** (alquilado a…, prestado por…, de casa de…).
- Al coger (ida) el material **sale** (`salidas`); al recoger (vuelta)
  **vuelve a su sitio**. La ficha enseña «4 en Villancicos Solidarios».
- **Instalación**: se activa («Montar el coro», lista de coger) y se
  desactiva («Recoger», lista de vuelta); mientras está activa su material
  está allí. Cambiar su contenido queda en el historial.

### 5.7 Revisar (F5)

- Elegir lugar o caja → lista de lo esperado, de una mano: ✓ · ✗ · ↪.
  Escanear marca ✓. Lo que no es de aquí → «Mover aquí». Cerrar = lo no
  marcado pasa a «no aparece». Casillas: limpio, cintas, probado.
- **Día de pruebas**: lo averiado y lo por probar, en fila: funciona / sigue
  mal / retirar.

## 6. Diseño

- `design.md` manda: ámbar para la acción principal y lo que falta; color
  de categoría solo en el icono; el **color de zona** es un dato (la cinta
  de verdad) y va como punto pequeño, nunca de fondo.
- Filas ≥ 56 pt en lo que se usa de pie (coger, revisar); 44 en el resto.
- Hojas del sistema (`BottomSheet`) para editar; nada de formularios
  largos: chips, pasos (−/+), y «Más» plegado.

## 7. Escritorio (F7, segunda vuelta)

Tabla densa con columnas que se eligen y se ordenan, filtros en una
columna lateral, ficha en panel a la derecha (sin cambiar de pantalla),
selección con mayúsculas y ⌘, edición en línea, arrastrar piezas a una caja
o a un lugar, atajos (/, N, E, Supr), impresión de etiquetas e
importaciones con vista previa. Con ancho ≥ 1000 pt: que se vea como una
herramienta de escritorio, no como una app estirada.

## 8. Fases

| Fase | Qué                                                                                                                       | Estado         |
| ---- | ------------------------------------------------------------------------------------------------------------------------- | -------------- |
| F0   | Este plan                                                                                                                 | ✅ 13/12       |
| F1   | Modelo puro (taxonomía, inventario, búsqueda y filtros), almacén sin red, Firebase en `tecnica/`, montajes mudados; tests | ✅ 13/12       |
| F2   | Inventario en el móvil: entrada, lista con filtros, alta en ráfaga, ficha y pieza, lugares y cajas, edición en bloque     | ✅ 13/12       |
| F3   | Códigos: escanear (abrir, asignar, alta), separar lote para etiquetar, PDF de pegatinas QR                                | ✅ 13/12       |
| F4   | Montajes con el inventario (pedir, agrupar por sitio, salidas y vueltas, orígenes) e Instalaciones                        | ✅ 13/12       |
| F5   | Revisar y ordenar; día de pruebas; historial a la vista                                                                   | ✅ 13/12       |
| F6   | Fotos (Storage) e IA (ficha desde modelo, pedido → borrador)                                                              | pendiente (§9) |
| F7   | Escritorio web a fondo                                                                                                    | pendiente      |

## 9. Lo que hace falta del usuario

- **Reglas** (cuando se reactiven), en `mcmapp/mcm-app/database.rules.json`:

  ```json
  "tecnica": {
    ".read": "auth != null",
    ".write": "auth != null"
  }
  ```

  (y quitar el bloque `montajes`, que ya no se usa). Para Storage (F6):
  `match /tecnica/fotos/{rest=**} { allow read: if true; allow write: if
  request.auth != null && request.resource.size < 1024 * 1024 &&
  request.resource.contentType.matches('image/.*'); }`.

- **F6**: confirmar que el proyecto tiene Storage activo (Blaze lo tiene:
  hay funciones programadas) y poner la clave de Claude como secreto:
  `firebase functions:secrets:set ANTHROPIC_API_KEY`; desplegar con
  `firebase deploy --only functions:cantoral`.
- **Etiquetas**: cuando lleguen, escanear una para ver qué llevan (el
  código se guarda tal cual, sirva la que sirva).

## 10. Cómo quedó (se va rellenando)

**F1.** `services/inventario/` (`taxonomy`, `model`, `query`, `store`,
`firebase`) y `hooks/useInventario.ts`; tests `inventarioModel`,
`inventarioQuery` e `inventarioStore`. Los montajes leen y escriben en
`tecnica/montajes` (fichero local `tecnica-montajes`).

**F2.** Rutas `tecnica` (entrada; «Equipo técnico» de Ajustes lleva aquí),
`inventario`, `alta`, `ficha` y `lugares`, todas tras la contraseña del área.

- Piezas en `components/inventario/`: `parts` (icono de categoría, punto de
  zona, estado, contador de 56 pt, chips), `SpecsEditor`, `InvRow`,
  `FacetSheet`, `DestinoSheet` (elegir sitio o caja, y crear un lugar sin
  salir), `LugarSheet`, `EstadoSheet`, `DuenoSheet`, `PiezaSheet` (con su
  historial) y `FichaSheet`.
- Una zona nueva de arriba recibe sola un color de cinta libre
  (`colorLibre`). Los espacios y las cajas con nombre del §1 se metieron en
  la base de datos el 13/12 (Iglesia azul, Salón rojo; las cajas, sin sitio).
- Las cajas y las piezas con mote van en su fila del inventario, con su
  nombre (`Fila.title`).
- El alta recuerda el último sitio mientras la app sigue abierta y ofrece
  **modelos habituales** por tipo (SM58, SM57, Beta 52A, Stagepas…):
  `modelos` en la taxonomía.
- Probado en web (Chromium, 390 pt): sembrar lugares, alta de cables y micros
  (lote y uno a uno), lista, ficha y borrado, sin errores de consola.
- Pendiente para F7: los chips que se deslizan no llevan el elegido a la
  vista al abrir una hoja de edición.

**F3.** `services/inventario/codes.ts` (códigos `MCM-0001`, escanear,
etiquetar separando una unidad de un lote, `ponerQR`), `pegatinas.ts`
(los dos formatos de hoja, SVG del QR con `qrcode`) e `imprimir.ts`
(expo-print y compartir en el móvil; ventana de imprimir en web).
`components/inventario/CodeScanner.tsx` (cámara con carga perezosa; en web,
un campo) y `useEscanearAbrir.tsx` (lo que pasa al escanear desde cualquier
pantalla). Tests `inventarioCodes` e `inventarioPegatinas`.

- Probado en web: escanear (escrito) un código nuevo → alta con ese código →
  volver a escanearlo en minúsculas abre la pieza; PDF de pegatinas.
- Ricky y Hannah llevan ya `MCM-0001` y `MCM-0002` (de la prueba; sirven).

**F4.** `services/inventario/salidas.ts`: la salida de cada montaje se
calcula de sus marcas (cogido a la ida − recogido a la vuelta) y se guarda en
`inventario/salidas/<id>` solo si cambia (`MontajeScreen`). Una pieza
concreta va tal cual; «2 SM58» reparte entre las que no tiene otro montaje,
prefiriendo las que ya tenía. `lugarAhora` / `dondeAhora`: lo instalado
cuenta en el lugar de la instalación (filtros, grupos, zonas, avisos); lo de
un evento, en «En Villancicos». «Fuera» solo cuenta eventos. Borrar un
montaje o archivar una instalación suelta su salida (`soltarSalida`); un
evento archivado no, para que lo no recogido siga a la vista.

- Montajes: `ref` y `origen` en las líneas (`services/montaje/model.ts`),
  `services/montaje/inventario.ts` (sitios vivos, añadir sin repetir),
  `InventarioPickerSheet`; `kind: 'fija'`, `lugar` y `hasta` en el índice;
  «Instalaciones» aparte en la lista.
- `model.ts` pasaba de 1000 líneas: la lectura está en `parse.ts`.
- Probado en web: instalación en Iglesia › Coro, Ricky del inventario, marcado
  cogido → el inventario lo agrupa en «Iglesia › Coro · …»; borrar el
  montaje lo devuelve a su sitio. Los datos de prueba están borrados.

**F5.** `services/inventario/revisar.ts`: lo esperado de un lugar (con sus
estancias y lo instalado allí; lo de dentro de una caja, con la caja),
marcas por pieza en `revisiones/<id>/m/<pieza>` (cada una su ruta: varias
personas a la vez sin pisarse), `cerrar` (visto, mover lo de otro sitio —un
lugar o una caja— y lo encontrado, y lo no marcado a «no aparece» si se
elige) y `probada` (estado, visto probado y línea en el historial aunque el
estado no cambie). La revisión se crea con la primera marca.

- Pantallas `RevisarScreen` (ruta `revisar`, con `lugar` o `dentro`; sin
  ellos, elegir qué y las revisiones a medias) y `PruebasScreen` (ruta
  `pruebas`). Accesos: bloque «Revisar y probar» de la entrada (el día de
  pruebas solo si hay algo) y «Revisar lo de dentro de …» en la ficha de una
  caja. La entrada enseña también las instalaciones activas.
- Probado en web: revisar Iglesia › Coro, «Hay algo más» → Ricky, cerrar →
  Ricky en el coro; volver a revisar, marcar y desmarcar, cerrar dejándolo
  como estaba. Después se devolvió todo a «Sin sitio» (queda el rastro en el
  historial de Ricky, Hannah y el flight case de la mesa, y la revisión
  cerrada).
- Para F7: la lista de revisar en escritorio puede ir a dos columnas; el día
  de pruebas no separa lotes (un «funciona» vale para todo el lote).

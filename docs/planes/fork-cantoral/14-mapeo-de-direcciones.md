# 14 · Mapeo de direcciones

> **15/12/2026.** El «contrato» entre el escenario y el control de sonido,
> canal a canal: qué fuente va a qué canal de la caja (manguera / QU-PAC), por
> qué entrada llega a la mesa, en qué fader y banco, a qué DCA, y adónde salen
> las mezclas. Vive en el área técnica (`10`, `13`), junto a los montajes.

## 1. Lo que pidió el usuario (15/12)

- **Importar** los mapeos que vengan: suelen tener el mismo formato, pero a
  veces traen columnas nuevas. Van **de un montaje** (evento) o sueltos.
- **Que no sea una tabla** (en el móvil queda fatal). Tres vistas: **Todo**,
  **Mesa** (fader a fader, para montar la escena) y **Escenario** (para quien
  conecta: «micro cantante 2, SM58, al 4 de la manguera, llega a la 35»).
- **Estados por canal**: por conectar → conectado → probado, y **falla**,
  con notas e incidencias. En tiempo real para todos y con quién lo marcó.
- **iPad** sobre todo, y móvil y escritorio cómodos.
- Casos: «¿el cable 2 dónde está?», «falla el cable».
- **Material**: cuántas unidades hacen falta de cada cosa, frente al
  inventario. Sin escribir en el inventario aún (alta en bloque: después).
- **IA sin paja**: importar de forma determinista y que luego la IA lo
  revise todo. Errores e incoherencias **detectados y con arreglo
  sugerido**, y que **se vea claro si la IA lo está mirando** o si falta que
  conteste.
- Importar el mapeo del Edificio Hucha en Villancicos Solidarios (19/12).
- **Segunda tanda (15/12, noche)**: una **vista de tabla** como el documento
  original (adaptada), un **lápiz** para editarlo todo sin cambiar de
  pantalla, **acciones en bloque** sobre varios canales, una lista de
  arreglos para aceptar de golpe («acepto, acepto, acepto») e **ideas de
  mejora** de la IA aunque no haya errores.

## 2. Decisiones

| #    | Decisión                                                                                                                                                                                                                                                              |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M-01 | **Nodo `tecnica/mapeos`** (el mismo `tecnica/` del inventario): `lista/<id>` (índice ligero, con el progreso) y `datos/<id>` (`sec`, `can`, `est`, `notas`, `hz`, `ia`). Mismo almacén sin red que montajes e inventario: copia en disco, cola y escritura en bloque. |
| M-02 | **El importador no adivina**: lee la tabla tal cual. Las columnas conocidas van a su campo y **las nuevas se guardan y se enseñan igual** (`extra`). Lo raro se avisa, no se arregla a escondidas.                                                                    |
| M-03 | **Dos revisiones**: la de la app (reglas, sin red, al momento) y la de la IA (Claude, en una función). **La IA solo sugiere**: nada toca el mapeo sin que alguien pulse «Arreglar».                                                                                   |
| M-04 | **La revisión con IA es de todos**: su estado (`pidiendo`, `listo`, `error`) se guarda en Firebase. Lo ve todo el equipo, con quién la pidió y hace cuánto, y contesta aunque quien la pidió cierre la app. Una petición sin respuesta en 4 min cuenta como fallida.  |
| M-05 | **Cada hallazgo tiene un id estable** (de su contenido), así lo que dice el equipo («lo miro yo», «arreglado», «da igual») sigue en la siguiente revisión.                                                                                                            |
| M-06 | **Un toque para marcar**: el botón de estado de cada canal avanza por conectar → conectado → probado (56 pt, como el directo). Falla, con motivo, desde el detalle.                                                                                                   |

## 3. Importar

`services/mapeo/importar.ts` (`leerMapeo`). Formatos:

- **Markdown** (Google Docs → Archivo → Descargar → Markdown): el camino
  principal. Cada tabla es una sección; el título de encima le da nombre y
  tipo (entradas, salidas o tabla genérica) y el banco («→ Banco F»).
- **Enlace de Google Docs** («Traer»): pide la exportación en Markdown. Si
  el documento no es público, se avisa y se descarga a mano.
- **Pegar** TSV (de Sheets), CSV o HTML.

Las filas vacías («libre») se conservan: cuentan para el banco y el fader.
Desde un montaje, el mapeo queda unido a él. Al importar se puede pedir ya
la revisión con IA.

## 4. Revisión

**La de la app** (`services/mapeo/revisar.ts`), al momento y sin red:

- una entrada de mesa, un canal de caja o una salida usados dos veces;
- una **toma física** de la mesa usada dos veces (`#12`); `IP39-4o` (letra o por cero);
  `#21` a secas (dice la toma, no el IP: §4.1);
- dudas del documento (`¿B2?`, `B4?`, `??`, «revisar…»), celdas a medias
  (`.`);
- un canal sin DCA cuando el resto de su grupo lo lleva (y el DCA que
  sería);
- huecos de numeración, nombre y destino que no casan (MTX 2 → MTX1), un
  canal directo a la mesa con canal de manguera…

Cada hallazgo dice qué pasa, va a sus canales y, si se puede, trae
**«Arreglar»** con el valor sugerido.

### 4.1 `#N` e `IPN` (19/12)

En la columna de la mesa, **`#N` es la toma física** (el conector de la mesa
donde se enchufa) e **`IPN` el canal digital** (input processing) al que se
patchea: `#12 - IP29` = se enchufa en la 12 y suena en el IP29 (usuario,
19/12; antes la app tomaba `#21` por una errata de `IP21`). La revisión
(`entradasMesa`, `tomaMesa`):

- los **canales IP** repetidos, como antes (`#12 - IP29` cuenta como IP29);
- las **tomas físicas** repetidas: la de `#N` en la columna de la mesa o en
  el destino (`Mesa #9`); sin ella, la del patch de fábrica (IP12 → toma 12).
  Lo que llega por QU-PAC (caja digital) no ocupa tomas; las estéreo (`ST3`)
  y los rangos (`IP39-40`) tampoco. Error si las dos filas dicen su toma;
  aviso si una se supone («Pon «#toma - IP»»);
- `#21` a secas es duda, con arreglo `#21 - IP21`.

**La de la IA** (`services/mapeo/ia.ts` → función `revisarMapeo`,
`functions/mapeoIa.js`):

1. La app pone `ia.estado = 'pidiendo'` (se ve en todos los dispositivos con
   un punto que late: «La IA lo está mirando…», quién y hace cuánto).
2. Llama a la función con el mapeo en texto y lo que la app ya ha visto (la
   IA no lo repite).
3. La función pide a **Claude Opus 5.5** una respuesta con **esquema fijo**
   (salida estructurada): nivel, frase, canales y un arreglo opcional de un
   solo campo. Con **respaldo en el servidor** (`fallbacks: "default"`): si
   el modelo declina, la API sigue con otro dentro de la misma llamada.
4. Valida (canales que existen, campos editables, sin repetidos, máx. 40) y
   escribe `ia = { estado: 'listo', at, items, resumen }`, o `error` con una
   frase que se entienda.

Además de errores, avisos y dudas, la IA puede proponer hasta 8 **ideas**
(nivel `mejora`: agrupar en un DCA, ordenar faders, nombres más claros, un
micro que falta, reservar huecos). Salen aparte («Ideas para mejorar el
mapeo»), no cuentan como «por revisar» y, si son de un solo campo, traen su
arreglo.

**Aceptar en bloque**: cuando hay 2 o más arreglos aplicables (de la app o
de la IA), Revisar enseña «N arreglos listos para aplicar»: la lista con
`campo: actual → nuevo`, todos marcados; se quitan los que no convenzan y
«Aplicar N arreglos» los escribe de una vez (un cambio por canal, apuntado
en sus notas). `arreglosAplicables` (`revisar.ts`) descarta los de canales
que ya no existen, los que no cambian nada y los repetidos.

Límite: 20 revisiones por hora y persona. Pruebas: `revisarMapeoIa.test.ts`.

**El mapeo del Hucha** sale con 17 cosas: IP22 en Chica 2 y en Trompeta; el
Violín «#23» frente a Chica 3 en IP23; `#21`/`#23` como `IP`; `IP39-4o`; la
Guit Acus #2 directa con `¿B2?`; «MTX 2» que va a MTX1; Presentador, Pianos
y Toms sin DCA; las dudas `¿B2?`, `B4?`, `B5?`, «??» y «Revisar input mesa
libre»; y el DCA «.» del Presentador.

## 5. Material

`services/mapeo/material.ts`: de cada canal sale lo que hace falta (micro o
caja, cable, petaca…), sumado por tipo y comparado con el inventario
(`13`) por palabras del nombre (`enInventario`). Solo se lee el inventario.
**Pendiente**: dar de alta en bloque lo que falte.

## 6. Vistas

`screens/MapeoScreen.tsx` y `components/mapeo/`:

- **Todo**: cada canal con su recorrido (caja → entrada → fader) y su
  estado. Búsqueda por número, fader, entrada, nombre o micro («2», «D2»,
  «IP22», «SM58»).
- **Mesa**: tiras de fader por bloques de 4, como en la mesa; DCA con lo que
  llevan; salidas. En iPad apaisado, dos bloques por fila.
- **Escenario**: por caja / zona, en el orden de conexión, con «Todo
  conectado» por grupo.
- **Revisar**, **Material**, **Incidencias** y **Prueba de línea** (un canal
  enorme cada vez: Suena / No suena / Saltar).
- El detalle de un canal: en un panel lateral a partir de 1024 px, en hoja
  abajo en el móvil. Estado, «¿Falla algo?» con motivos, notas, hallazgos y
  edición de campos.

### Tabla, lápiz y selección (15/12, segunda tanda)

- **Tarjetas | Tabla** (arriba de Todo, o en ⋯): la tabla enseña **las
  columnas del documento original, con su nombre y en su orden**
  (`services/mapeo/tabla.ts`; el importador guarda la cabecera en `cols`),
  las nuevas incluidas. Una tabla por sección, con raya entre bloques de 4,
  estado a la izquierda y deslizable de lado en el móvil.
- **Lápiz** en la cabecera (o ⋯ «Editar el mapeo»): todo se ve igual, pero
  cada celda de la tabla, el título de cada sección, la fecha y el lugar, y
  el detalle del canal (columnas nuevas incluidas) se pueden cambiar. Se
  guarda al salir de la celda y queda apuntado. Con el lápiz se pueden
  **añadir y quitar filas**.
- **Varios canales a la vez**: mantener pulsada una tarjeta (o ⋯ «Elegir
  varios canales»). La barra de abajo cambia: marcar todos como
  conectados / probados / por conectar / fallan, **cambiar un dato** en
  todos (p. ej. el DCA), quitar las filas (con el lápiz), elegir todos los
  que se ven, y cerrar.
- **El documento original**: si el mapeo vino de un enlace (Google Docs),
  ⋯ «Abrir el documento original». El PDF en sí no se guarda (§8).

### Más sencillo (17/12)

El usuario: «ahora agobia un poco». Menos cosas a la vez y cada una con
un solo sitio:

- **Cabecera**: una tarjeta con «6 de 42 conectados», la barra y cuatro
  cifras (Por conectar / Conectados / Probados / Fallan). **Las cifras son
  el filtro**: tocar una enseña solo esos; otra vez, todos. Fuera la fila de
  chips de filtro y las píldoras de revisión / ideas / IA (eso vive en
  Revisar, con su globo en la barra).
- **Tarjeta de canal**: solo texto, sin cajas dentro de la caja. Fader
  grande a la izquierda, **quién o qué** de título (si el nombre es genérico
  —«Unidireccional 2»— y lleva persona entre paréntesis, la persona: «Chica
  2»), debajo el nombre y el micro, y una línea con el recorrido
  («QU-PAC D2 → IP22», lo dudoso en ámbar) y el DCA. A la derecha, el botón
  de estado (56 pt). `services/mapeo/vistas.ts` (`tarjetaCanal`,
  `nombresCanal`) decide qué va en cada sitio según la vista.
- **Tarjetas | Tabla**: un botón dentro del buscador, no otra fila.
- **Detalle**: primero el estado (cuatro botones grandes); los motivos de
  fallo solo si falla; luego recorrido, DCA, lo que no cuadra y notas.
- **Revisar**: el único botón lleno es el del arreglo; «Lo miro yo», «Da
  igual» y compañía son texto.
- El ⋯ se queda en lo que no se usa a diario (nombre, fecha y sitio;
  importar; el documento original…).

### Iconos (19/12)

El usuario: «las tarjetas son todas súper iguales; iconitos de guitarra,
micro, teclado si se detectan». Cada canal lleva el dibujo de lo que es
(`iconoDe`, más fino que `tipoDe`: guitarra, bajo, teclado, violín, viento,
percusión, diadema, ordenador) en el color de su tipo (`SignalHues`), con
fondo del mismo color muy suave. En tarjeta (48), fila y tira (36) y prueba
de línea (72). Los dibujos que Material no trae van en
`components/mapeo/glyphs.tsx` (SVG, solo JS).

## 7. Desplegar (una vez)

- **Reglas**: las de `tecnica/` que pide `13` §9 cubren también
  `tecnica/mapeos`; nada nuevo.
- **Función**: en `functions/`, el secreto y el despliegue del codebase
  `cantoral` (README de `functions/`). **Volver a desplegarla tras el
  17/12** (§9: no escribe en un mapeo borrado ni pisa una petición más
  nueva). Sin desplegar sigue funcionando como antes.

## 8. Pendiente

- Alta en bloque en el inventario de lo que falta (§5).
- Exportar el mapeo (PDF para pegar en la mesa).
- Guardar el archivo original (PDF/DOCX) con el mapeo (Storage) para verlo
  tal cual; hoy solo se abre el enlace de origen.
- Historial completo de cambios por canal (hoy: quién marcó el estado y las
  notas).

## 9. Arreglos (17/12)

Repaso independiente. Cada uno con su test en
`__tests__/mapeoArreglos.test.ts`:

1. **Cola atascada**: una columna del documento con `/`, `.`, `#`, `$`, `[`
   o `]` en el nombre hacía que Firebase rechazara el envío entero y no se
   mandaba nada más. Ahora se limpian las claves al importar y al enviar
   (también lo que ya estaba en la cola).
2. **Reimportar** movía las notas, las marcas de revisión y la IA a otro
   canal: ahora se rehacen por canal y la IA vieja se borra.
3. **Marcas que tapaban problemas nuevos**: «Da igual» en un aviso ocultaba
   otro distinto con el mismo id. La marca guarda la huella del texto.
4. **Prueba de línea**: «No suena» se quedaba en el mismo canal.
5. **% de avance** pisado al abrir: solo se escribe con el mapeo bajado.
6. **Duplicar** desde la lista no hacía nada si el mapeo no se había
   abierto; ahora lo baja mientras se rellena el nombre y, si no puede,
   lo dice.
7. **IA**: los avisos suyos que coinciden con uno de la app se ocultaban
   aunque propusieran otra cosa; tiempo de espera más largo; una revisión
   vieja ya no pisa a la nueva (función, §7).
8. **Importar de HTML**: celdas combinadas (`rowspan`) y párrafos dentro de
   una celda.
9. **Tipo de canal**: «Piano» con un SM58 salía como voz; se mira primero
   el nombre.
10. **Tabla**: lo escrito en una celda se perdía al cambiar de vista sin
    salir de ella.
11. **Editar un canal** reescribía el canal entero (y pisaba lo que otro
    cambiaba a la vez); ahora solo los campos que cambian.

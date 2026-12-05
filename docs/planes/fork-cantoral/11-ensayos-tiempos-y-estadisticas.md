# 11 · Ensayos, tiempos, escaleta y estadísticas

> **Ideas anotadas el 4/12/2026. No empezar sin repasarlas con el usuario.**
> Mezcla de app y panel de admin; se afinan antes de hacerlas.

## 1. Editar una canción en el ensayo (rápido) y reportar fallos

**Lo que hay hoy**: el editor de canciones **ya está** (⋯ → «Editar
canción», solo para quien es admin; pestaña Texto con ayudantes, y el
ayudante «Partitura»). Guarda en el cantoral (≈ 2 min hasta que se publica)
y, si quien dirige lo tiene abierto, lo reenvía al coro al momento.

**Lo que falta**:

- **Edición rápida dentro de la hoja**: en el ensayo, «este acorde está
  mal» → tocar el acorde → cambiarlo o moverlo de sílaba → guardar. Sin
  abrir el editor entero. Es un menú de dentro (distinto de los apuntes, que
  son el menú de fuera).
  - ✅ **Hecho el atajo (05/12/2026)**: toque largo en la línea → «Corregir
    los acordes» (lo primero del menú de admin) → el editor se abre en
    Acordes con esa línea marcada y a la vista
    (`utils/songEditorFocus.ts`, `__tests__/quickChordEdit.test.tsx`).
    Corregir es tocar, arrastrar y «Guardar». Queda la versión sin salir de
    la hoja, si con el atajo se queda corto.
- **Cuidado con no perder ediciones**: guardado explícito, aviso si otro ha
  cambiado la misma canción mientras tanto, y deshacer.
- Que llegue a todos al momento (en el directo ya pasa; fuera de él, con la
  escucha de `songs/updatedAt` en cuanto se publica). Mirar si se puede
  acortar el viaje NAS → GitHub → Firebase.
- ¿Quién puede? Hoy solo admins. Valorar «quien dirige el ensayo» con el
  código de dirigir.
- **Reportar un fallo** más cómodo: tocar la línea → «aquí hay un fallo» →
  qué está mal (acorde, letra, otra cosa) + texto corto. Ya existe
  `songs/fallitos` (`ReportBugsModal`); hacer que salga de la línea, con la
  línea ya puesta.
  - ✅ **Hecho (05/12/2026)**: el apunte nuevo de una línea (toque largo)
    lleva «¿Está mal la canción? Avisa del fallo», que abre el aviso con la
    línea citada y «Acorde · Letra · Otra cosa»; el texto es opcional. Al
    Panel le llega «Acorde · en «…»: es un Sol» en `description`, y además
    `line`, `lineText` y `kind` (`utils/lineFault.ts`,
    `__tests__/quickChordEdit.test.tsx`).

## 2. Tiempos de las canciones

**Lo que hay hoy**: en un directo se mide cuánto está cada canción en
pantalla (`services/live/protocol.ts`) y sale un resumen al cerrar. **No se
guarda** en ningún sitio ni se hacen medias.

**Lo que falta**:

- **Estimación** antes de cantarla: por longitud (líneas/secciones) y ritmo
  (`{tempo}`, `{duracion}` si la tiene), más los cambios. Sirve para cuadrar
  un repertorio («este bloque dura ~22 min»).
- **Medición real**: lo que dura cada canción en pantalla en el directo
  (y en el ensayo, aunque ahí es menos fiable: marcar «ensayo» para no
  mezclarlo). Quitar lo que no es canción (presentaciones, pausas: ver §3).
- **Subirlo** al acabar (nodo nuevo, regla en `mcmapp`) y sacar **medias**:
  «se ha cantado 3 veces, media 3:40».

## 3. Escaleta en los repertorios

- Los **dos himnos** (el «Feliz Navidad» y el himno de Villancicos
  Solidarios) van **marcados en color** en el repertorio y con el aviso
  «aquí va la presentación del proyecto» (siempre se presenta ahí).
- Poder meter **huecos de escaleta** entre canciones: «Presentación», «Habla
  X», «Sorteo»… con duración estimada opcional. Se ven en la lista y en la
  consola del directo; no son canciones.
- Su tiempo cuenta en el total del bloque pero no en la media de las
  canciones.

## 4. Estadísticas (Villancicos Solidarios)

En la app (ver) y en el panel (archivo):

- Por evento: canciones cantadas, cuántas veces cada una, duración real
  vs. estimada, lo que estaba previsto y **no se cantó**.
- Histórico entre años: las más cantadas, medias por canción.
- **A mediodía** (2 bloques por la mañana y 2 por la tarde): ver los datos
  de la mañana y ajustar un poco los de la tarde (quitar/mover canciones
  para cuadrar el tiempo).

## 5. Hacer repertorios

- Se harán sobre todo desde el **panel de admin**, pero si sale sencillo,
  también en la app (ya se pueden armar playlists/repertorios; faltaría
  verlos con tiempos estimados, himnos y huecos de escaleta).
- Flexible: cualquier número de bloques; el caso normal, 2 + 2.

## 6. Datos

Todo lo que se sube (tiempos, estadísticas, escaleta compartida) necesita
nodo y regla nuevos en `mcmapp` (el fork solo escribe donde dice
`firebaseNodesGuard`).

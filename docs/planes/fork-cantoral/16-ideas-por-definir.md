# 16 · Ideas para definir y hacer cuando haya un hueco

> **Para qué sirve:** el usuario dice «me sobran tokens» o «quiero hacer algo
> y no sé qué». Se abre este documento, se elige **una** idea de §2 y se
> define con él antes de escribir código. Votos y notas del 25/12/2026.
>
> **Prototipos** (uno por idea, se prueban en el móvil):
> <https://claude.ai/artifact/7UM7Q7DdJ6HyGzMNBdq49u>. **Estudio** de otras
> apps: <https://claude.ai/artifact/VQPCqQQMHpJ9HbeCiXBoRa>. Los votos están
> en la colección `decisiones` del primero.

## 0. Cómo se usa (agente)

1. Enseña las tres ideas de §2 en una línea cada una, con el enlace al
   prototipo, y recomienda una. Orden recomendado: Pantalla y mando, El
   orden de hoy, Fondo sonoro.
2. Haz las preguntas de «Por definir» de **esa** idea, todas juntas y con la
   opción recomendada marcada. No preguntes lo que ya está en «Lo que dijo».
3. Con las respuestas, ajusta el prototipo si cambia algo que se ve. Cuando
   dé el visto bueno, apunta la decisión aquí y pasa la idea a `TODO.md`
   como tarea. Solo entonces se programa.
4. Todo lo marcado «propuesta» es de Claude, no una decisión del usuario.

## 1. Las que han salido «sí»

Tienen voto, pero antes de programarlas hace falta el diseño de cada una.

### 1.1 Asistente de repertorios (nace de «Menos cejilla»)

**Lo que dijo:** la cejilla es solo **un criterio** de un asistente para
optimizar repertorios. Otro, para Villancicos Solidarios, es mezclar bien:
«dos clásicos, una versión, uno actual, otra vez dos clásicos o así». Algunas
canciones se quedan **fijas**, como las de inicio y final. La cejilla vale
también para lo que no es Navidad. Tiene que estar bien integrado y con una
interfaz bien hecha.

**Lo que ya hay:** las canciones de Navidad ya vienen clasificadas en
`clasicos` (21), `actuales` (18), `versiones` (6) y `otras` (7), así que el
patrón se puede calcular sin tocar el cancionero (semilla del 19/12). La
cejilla de cada canción en la lista está en `services/repertorios/model.ts`.

**Dato:** los seis bloques de 2026 tenían entre 16 y 19 cambios de cejilla
en 24 canciones; moviendo cada una dos puestos como mucho, entre 11 y 14.

**Por definir:**

- ¿Solo reordena lo que ya está en la lista, o también propone canciones que
  faltan hasta llegar a los minutos? (propuesta: primero reordenar)
- Si el patrón y la cejilla chocan, ¿cuál manda? (propuesta: el patrón)
- ¿Qué hace con las `otras` y con los villancicos sin subcategoría?
- ¿Trabaja bloque a bloque o reparte entre todos los del día?
- En la misa el orden lo marca la liturgia: ¿se ofrece ahí? (propuesta: no)

### 1.2 Modo aprendiz (nace de «Acordes que sé»)

**Lo que dijo:** solo aparece si marcas en algún sitio «Aprendiendo a tocar la
guitarra». Eso desbloquea esta opción y quizá otras. Incluye los **diagramas
de los acordes**, pensados para ir aprendiendo. Hay que pensar dónde se
integra. **Solo en MCM Cantoral**, no en MCM App.

**Dato:** con los nueve acordes abiertos habituales, 54 de las 320 canciones
con acordes se tocan tal cual y otras 56 cambiando la cejilla de sitio (en 21
de ellas queda en el traste 6 o 7).

**Por definir:**

- ¿Dónde se activa? (propuesta: Ajustes, junto a qué instrumento tocas)
- ¿Qué más desbloquea, además del filtro y los diagramas?
- ¿Tocar un acorde en la hoja enseña su diagrama? La hoja es zona espejo:
  tiene que quedar apagado en MCM App.

### 1.3 El público pide

**Lo que dijo:** sí, sin notas.

**Lo que ya hay:** la letra pública con QR (`/letra`,
`docs/funcionalidades/LETRA_PUBLICO.md`), que hoy es solo de lectura.

**Por definir:**

- ¿Las candidatas las elige quien dirige o salen de lo que queda del bloque?
- ¿El público ve cómo va la votación, o solo el resultado?
- Que vote gente sin cuenta exige un nodo nuevo de Firebase, su regla en
  `mcmapp` (la despliega el usuario), un límite por móvil y ampliar la regla
  1 de `CLAUDE.md` y `__tests__/firebaseNodesGuard.test.ts`. Conviene verlo
  junto a la auditoría de seguridad, que está aplazada.

## 2. Más adelante: por definir ★

### 2.1 Pantalla y mando

**Qué es:** el ordenador enseña solo la letra, enorme, y se pasa desde el
móvil o el iPad. Se puede dejar la pantalla en negro sin perder el sitio.

**Lo que dijo:** «Déjalo anotado y lo pensaremos mejor». Ya eran «luego» la
pantalla grande (I-02) y la proyección para la misa (I-08).

**Lo que ya hay:** `lyricSlides` (`utils/publicLyrics.ts`) parte la letra en
diapositivas, el directo sincroniza los aparatos y «Solo la letra» ya pone el
navegador a pantalla completa con la letra grande. La vista 16:9 está
apuntada en `LETRA_PUBLICO.md` («Pendiente: diapositivas 16:9»).

**Por definir:**

- ¿Dónde falla hoy proyectar con «Solo la letra»? Empezar por aquí: igual
  basta con mejorarla.
- ¿Pasa la letra quien dirige u otra persona? (propuesta: otra, en la misa)
- ¿Es para la misa, para conciertos o para las dos?
- ¿Cuántas líneas por diapositiva, qué fondo, y si se ve el título?
- ¿Tiene que funcionar sin internet, solo con la wifi del coro?

**Primer paso pequeño (propuesta):** la vista 16:9 de `/letra`, pasada con las
flechas del teclado. El mando desde el móvil, después.

### 2.2 El orden de hoy

**Qué es:** quitar, repetir o mover estrofas de una canción solo para una
playlist, sin tocar la canción, y ver cuánto va a durar.

**Lo que dijo:** puede estar bien **vinculado a eventos o a playlists**, pero
hay que reflexionarlo.

**Lo que ya hay:** mapa de la canción de solo lectura, duración estimada
(`utils/songDuration.ts`) y cejilla, tono y partes propias de cada canción de
la lista.

**Por definir:**

- ¿Vive en la playlist, en el evento o en los dos? Si está en los dos, ¿cuál
  manda?
- ¿Basta con quitar y repetir, sin mover? (propuesta: sí, es bastante menos)
- ¿Cómo se ve lo quitado: desaparece o queda en gris?
- ¿Se puede cambiar en pleno directo o solo al preparar?
- ¿Qué pasa con los apuntes anclados a una estrofa quitada o repetida?

**Riesgo:** es la más grande. Toca la hoja (zona espejo), las listas
compartidas y el protocolo del directo.

**Primer paso pequeño (propuesta):** ocultar estrofas en una playlist propia,
sin directo ni compartir.

### 2.3 Fondo sonoro

**Qué es:** un sonido largo y suave en el tono de la canción, para la oración
o para enlazar dos canciones.

**Lo que dijo:** «Ya vemos más adelante para ver el tono».

**Lo que ya hay:** el motor de audio del metrónomo
(`services/metronome/engine.ts`, `react-native-audio-api`).

**Por definir:**

- Lo primero es **escucharlo**: ¿gusta un sonido sintetizado o hacen falta
  grabaciones? El del prototipo es básico.
- ¿Sigue solo el tono de la canción, con su cejilla, o se elige a mano?
- Al cambiar de canción, ¿se funde con el tono nuevo o se para?
- ¿Suena solo en un aparato o lo controla quien dirige?

**Primer paso pequeño (propuesta):** tres sonidos en el prototipo para elegir
uno con altavoces de verdad.

## 3. De momento no

- **«Me la sé»** (tapar la letra para memorizar): «Ya veremos esto». No
  proponerla salvo que el usuario la saque.

## 4. Del estudio, sin votar ni prototipo

No están decididas. Solo si pide ideas nuevas.

- **Voces por cuerda:** oír tu voz sola para aprenderla. Alguien tiene que
  grabarlas y hay que decidir dónde se guardan.
- **Repetir una parte del audio, más despacio:** casi todas las canciones
  enlazan a YouTube o Spotify, que no se controlan igual que un audio propio.
- **Encontrar tu tono cantando:** encaja con el afinador que ya hay.

Otras cosas pendientes de hablar viven en `TODO.md`: «Aparcado», «E.
Explicar al usuario» y «Que un maestro suba su cantoral más nuevo».

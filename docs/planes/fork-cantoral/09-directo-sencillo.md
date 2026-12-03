# 09 · Directo sencillo y apuntes que llegan solos (03/12/2026)

> Decisiones tomadas el 03/12/2026 a partir de lo que pasó probando el modo
> Navidad. **Manda sobre `04-directo.md` y `05-apuntes-y-partituras.md`**
> donde los contradiga (el PIN de maestro de D-08 pasa a ser el «código para
> dirigir», y los apuntes del directo dejan de ser un registro de eventos).

## 0. Lo que falló

1. **Tarjeta del evento**: «Unirme al directo» respondía «No hay ningún
   directo con esa clave» si nadie lo había abierto, y nada decía cómo
   abrirlo ni quién.
2. **PIN de maestro**: salía en la hoja de unirse, sin decir de dónde sale
   ni para quién es.
3. **Dos directos a la vez** (el del evento y otro que abro yo con mi coro,
   con otra playlist): no había forma de que mi gente viera el mío primero.
4. **Apuntes**: viven solo en el aparato donde se escriben. En directo solo
   viajaban los que quien dirige escribía **durante** el directo (los de
   antes, no), los borrados no viajaban y quien entraba tarde se perdía los
   anteriores a los 50 últimos.

## 1. Principios

- **Dos verbos**: Seguir y Dirigir.
- **Seguir = cero toques y cero códigos.** Si el directo aún no ha empezado,
  se espera y se entra solo.
- **Dirigir = un toque y, como mucho, un código de 4 cifras**, el mismo para
  todos los que dirigen ese directo.
- **Los apuntes de Todos y de instrumento viajan con el directo y se
  actualizan solos** (altas, cambios y bajas). «Solo yo» nunca sale del
  aparato.

## 2. Un solo código: el «código para dirigir»

- Cada directo tiene **un** código de 4 cifras para dirigirlo (lo que antes
  era el PIN de maestro). En pantalla se dice **«código para dirigir»**,
  nunca «PIN de maestro». Por dentro sigue siendo `pin` y `masterPinHash`.
- **Evento** (lo pone MCM Panel, `/cantoral-navidad`):
  `songs/cantoralConfig/data/event.leadPinHash =
  contentHash('evento:' + liveKey + ':' + código)` (`contentHash` es el FNV-1a
  de `services/live/protocol.ts`; el panel lo espeja). El código **no se
  guarda nunca en claro**. Es una huella de 4 cifras: no es seguridad fuerte,
  es que no pueda ponerse a dirigir cualquiera por despiste.
- Al abrir el directo del evento con su código, **el `pin` del directo es
  ese mismo código**: los demás maestros entran con él, por la nube o por la
  wifi.
- **Directo propio** (un repertorio): la app inventa el código y quien dirige
  lo tiene siempre a mano en su menú de directo, junto a la clave y el QR,
  para dárselo a quien vaya a co-dirigir.

## 3. Tarjeta del evento (Inicio, modo Navidad)

- **Hay directo** → «Unirme al directo»: un toque, como siempre.
- **Aún no hay directo** → el mismo botón. La hoja dice **«Aún no ha
  empezado. En cuanto quien dirige lo abra, entras solo.»** con un indicador
  de espera. Escucha `choirSessions/<liveKey>` (suscripción) y la wifi del
  coro, y en cuanto aparece se une sola. Por este camino no vuelve a salir
  «No hay ningún directo con esa clave».
- **«Dirigir»** (acción secundaria y discreta en la tarjeta, y también en la
  hoja de espera: «¿Diriges tú?»): pide el **código del evento** y lo
  comprueba contra `leadPinHash`.
  - Si ya hay directo, se entra a dirigirlo con ese código.
  - Si no lo hay, se elige bloque (si el evento tiene más de uno, la lista
    con su hora; si solo tiene uno, va directo) y se abre el directo: clave
    `liveKey`, `pin` = el código y transporte `event.liveTransport` o el de
    serie. Sin hoja intermedia de clave y PIN.
  - Si el código está mal: «Ese no es el código del evento.»
  - Si el evento no tiene `leadPinHash` (panel viejo), se hace como antes:
    «Dirigir» desde el bloque, con la hoja de empezar.

## 4. Directos para ti: el de tu coro va primero

- Si tengo «mi coro» (`useMyChoir`) y alguien de mi coro abre **cualquier**
  directo (del evento o de un repertorio propio), sale en Inicio **arriba
  del todo**, encima del evento: «Tu coro está en directo · «Ensayo del
  sábado» · dirige David» [Seguir].
- **Cómo se sabe**: quien abre un directo y tiene «mi coro» lo anuncia en
  `choirs/<choirId>/live = { key, title, by, at }`. Las reglas de
  `choirs/$choirId` lo permiten y el test de nodos ya admite `choirs`. Al
  terminar se borra, pero solo si sigue siendo su clave. Quien sigue escucha
  ese nodo (una suscripción ligera) y, antes de enseñarlo, comprueba que la
  sesión existe y está viva (estado de menos de 12 h).
- **Orden en Inicio**: 1) el mío, si estoy dentro; 2) el de mi coro; 3) el del
  evento. Si el de mi coro **es** el del evento (misma clave), sale una sola
  tarjeta.

## 5. Hoja «Unirme a un directo»

En este orden:

1. **Para ti**: tu coro y el evento, si los hay.
2. **Cerca de ti**: la wifi del coro.
3. **Con la clave.**
4. **Escanear el QR.**
5. **Plegado al final**: «¿Vas a dirigir con alguien?» → «Código para
   dirigir», con la ayuda: «Te lo da quien abrió el directo (lo tiene en su
   menú de directo). Para seguir no hace falta.»

El instrumento se queda como está.

**Hoja de empezar** (Dirigir desde un repertorio):

- Dice «Código para dirigir», con la ayuda: «Para seguir no hace falta: basta
  la clave o el QR. Este código dáselo solo a quien vaya a dirigir contigo.»
- Si el repertorio es un bloque del evento con `leadPinHash`, pide el código
  del evento en vez de inventar uno.

## 6. Apuntes en directo: llegan solos

- **Qué viaja**: los apuntes de capa Todos y de instrumento (nunca «Solo
  yo») de las canciones del repertorio del directo.
- **Nube**: `choirSessions/<clave>/apuntes/<apunteId>` = el apunte. La clave
  es el **id del apunte**, no un id de evento: editar sobrescribe y borrar
  escribe `null`. Tope: `MAX_SHARED_APUNTES` (300).
- **Quien dirige** (y cada co-maestro): al empezar o entrar publica **todos**
  los apuntes compartibles del repertorio, también los que ya tenía. A partir
  de ahí sincroniza: escucha el almacén de apuntes y publica cualquier alta,
  cambio o baja en una canción del repertorio, comparando con lo último que
  publicó.
- **Wifi local**: los mismos datos por el protocolo. El evento `apunte` lleva
  el apunte, o `deleted: true` con su id. Quien entra tarde los recibe en la
  foto inicial.
- **Quien sigue**: los apuntes del directo se ven al momento en la hoja y se
  guardan en su aparato, para tenerlos después del directo. Si quien dirige
  borra uno, desaparece también en los que siguen (solo los que llegaron por
  ese directo).
- **Un seguidor que escribe un apunte de «Todos»** lo guarda en su aparato,
  como hasta ahora. La hoja de apunte se lo dice: «Lo verán todos cuando
  dirijas o compartas este repertorio».
- **Compatibilidad**: MCM App ignora este nodo. Las versiones viejas del
  cantoral ignoran lo que no entienden (`parseApunte` devuelve null).
- **Sin botón de actualizar**: no hace falta, porque llega solo y la hoja se
  repinta cuando cambia el almacén.

## 7. El mismo dueño con varios aparatos (web y móvil)

Los apuntes no tienen cuenta: viven en cada aparato. Para pasarlos de uno a
otro hay que compartir el repertorio (enlace, QR o coro) o abrir un directo.
Lo explica la ayuda de la hoja de apuntes. La sincronización por cuenta queda
para cuando haya `uid` (`06-administracion.md`).

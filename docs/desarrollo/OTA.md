# OTA: de `main` a `preview` y a `production` (y cómo deshacerlo)

> Cómo llega un cambio de solo JS a los usuarios sin pasar por las tiendas, y
> qué hacer si una OTA sale mala. Los workflows son la fuente de verdad:
> [`ota-preview.yml`](../../.github/workflows/ota-preview.yml) y
> [`ota-production.yml`](../../.github/workflows/ota-production.yml). La regla
> de `[skip-ota]` para cambios nativos está en
> [`CLAUDE.md`](../../CLAUDE.md) (sección "OTA").

## Qué es una OTA aquí

Una OTA (EAS Update) es **el bundle JS entero del commit publicado**, no solo
tu cambio. Lo recibe **todo binario instalado con la misma `runtimeVersion`**
(hoy `1.1.0`, en `app.json`; la 1.0.0 es la de tiendas hasta que salga la nueva) que mire ese canal. Dos consecuencias:

- Si el JS del commit necesita un módulo nativo que el binario de las tiendas
  no tiene, la app **crashea** al arrancar con esa OTA.
- Cambiar la `runtimeVersion` corta a propósito la cadena: los binarios viejos
  dejan de recibir OTAs nuevas.

## El flujo

El canal `preview` lo reciben las builds de prueba **y cualquier
instalación de tienda con el «Canal alpha» encendido** (ver abajo). Hay tres
ramas git y cada una publica a su canal de EAS Update al hacer push:

| Rama git     | Workflow             | Canal EAS    | Quién lo recibe                                            |
| ------------ | -------------------- | ------------ | ---------------------------------------------------------- |
| `main`       | — (no publica)       | —            | Es la rama de desarrollo: aquí se mergean los PR           |
| `preview`    | `ota-preview.yml`    | `preview`    | Solo las builds de prueba (perfil `preview` de `eas.json`) |
| `production` | `ota-production.yml` | `production` | Todos los usuarios                                         |

```
PR → main ──merge→ preview ──(se prueba en el iPhone del usuario)──merge→ production
```

1. **PR a `main`.** Nada se publica.
2. **A `preview`**: `git checkout preview && git merge main && git push`. En
   ~2 min hay OTA en el canal `preview`. El usuario la prueba en su iPhone
   (build de prueba). **Quien valida es el usuario**: nadie
   promueve a `production` sin que él lo diga.
3. **A `production`**, solo cuando el usuario diga que está bien. Para que
   salga **exactamente lo que se probó**, mergea `preview` (no `main`, que
   puede haber avanzado con commits sin probar): `git checkout production &&
   git merge preview && git push`. La reciben todos en el siguiente arranque
   (`checkAutomatically: ON_LOAD`) o cada ~15 min con la app abierta.

### Norma de ritmo (decisión del usuario, 2026-11-07)

> **Desde la publicación en tiendas (decisión del usuario, 13/12/2026)**: la
> app ya está publicada, así que las OTA vuelven a salir **a `production`**
> (y a `preview` a la vez): `git push origin HEAD:main`, y
> `main` → `preview` → `production` por avance rápido
> (`git push origin origin/main:refs/heads/preview origin/main:refs/heads/production`).
> Las tres ramas se mantienen iguales mientras no haya nada nativo
> pendiente. El 13/12 salió la primera (`cd1fe3e8`) con las tres iguales.
> (Sustituye a la del 06/12, «solo preview».)
>
> **Cambio de `runtimeVersion` (1.0.0 → 1.1.0, 13/12/2026)**: la última OTA
> para los binarios 1.0.0 es `cd1fe3e8`. Desde `8b9d332c` las tres ramas
> (`main`, `preview`, `production`) están en la línea **1.1.0**; sus OTA solo
> las reciben las builds 1.1.0, que **aún no existen en tiendas**. Los
> binarios 1.0.0 (también con el canal alpha) ya no reciben nada nuevo: un
> arreglo urgente para ellos va por una rama `hotfix/ota-rt-1.0.0` (sección
> «OTA a una versión vieja») desde `cd1fe3e8`. Ojo: el push a `production`
> con `[skip-ota]` en el rango no publica; el de `preview` sí pudo hacerlo
> (el guard de preview es distinto) y salió una OTA 1.1.0 que nadie recibe.
>
> Ojo: si el push a `preview` arrastra commits con `[skip-ota]` pero lo
> nativo del commit es **idéntico al de `production`** (ya está en el
> binario de tienda), el guard de `ota-preview.yml` **publica igual** (desde
> el 06/12/2026: antes la saltaba en verde y el canal alpha se quedó sin el
> scroll de Ajustes). Si el nativo difiere de `production`, rige lo de
> siempre. Una OTA saltada deja ahora un aviso (`::warning::`) en el run:
> **tras cada push, mira que el job `publish-*` no salga «skipped»**. Para
> forzarla a mano: workflow «OTA Preview» con `force` (Actions → _Run
> workflow_, o `gh api` a `actions/workflows/ota-preview.yml/dispatches`
> con `ref=preview` e `inputs[force]=true`).

- **Se trabaja en `main`.** Lo terminado se sube a `main` directamente.
- **Si hay que probarlo, va a `preview`** y se deja ahí reposando. `preview`
  puede acumular varias cosas.
- **`production` se mueve por tandas**, cuando hay un buen número de cosas,
  no por cada arreglo: cada OTA de `production` hace que a todo el mundo le
  salga la pantalla de actualizar.
- **Al cerrar una tarea, el agente dice cuántas cosas hay en `main` sin
  sacar a `production`** (`git log --oneline --no-merges origin/production..origin/main`).
- **En el Cantoral el agente saca la OTA él solo** (decisión del usuario,
  2026-12-05), y desde el **20/12/2026 valora cada cosa por separado**:
  - **Directa** (`main` → `preview` → `production`, avance rápido): lo
    pequeño, claro y de bajo riesgo, o lo que el usuario pide ya («OTA a
    todos lados»).
  - **A `preview` y acumular**: lo que conviene que el usuario valide antes,
    lo más arriesgado o lo que solo cobra sentido con otras cosas. Pasa a
    `production` poco a poco, por tandas, cuando el usuario lo da por bueno.
  - **Solo `main`**: documentación y cosas que no cambian la app.

  En todos los casos, nada nativo pendiente de build en el rango (abajo,
  «Cuándo NO empujar»). Lo dice al acabar: qué ha salido, adónde y qué tiene
  que mirar el usuario.

Cada publicación pasa primero por `verify.yml` (typecheck, typecheck de tests,
lint y tests): si está en rojo, **no se publica nada**. Los pushes se encolan
(`concurrency`), no se pisan.

## Cómo la aplica la app (sin preguntar)

Desde noviembre de 2026 **no hay modal de «¿te actualizas?»**: la app
comprueba, descarga en segundo plano y aplica sola (`contexts/OTAContext.tsx`,
reglas puras en `utils/otaAutoApply.ts`), enseñando la pantalla de «un
momentín» (`OTAUpdatingOverlay`: frasecitas musicales de `utils/otaPhrases.ts`, con villancicos
en modo Navidad, y notas que bailan por detrás, `components/OTADancingNotes.tsx`).

- **Update listo en los primeros 45 s de abrir la app** → se aplica ya.
- **Update que llega con la app en uso** (la comprobación de cada 15 min) → NO
  interrumpe; espera a que la persona vuelva a la app desde el fondo. Mientras
  tanto sale la insignia de Home, que lo aplica con un toque.
- **Cortafuegos anti-bucle**: tras una aplicación automática, no se hace otra en
  10 min (marca `otaLastAutoApplyAt` en `AsyncStorage`). Si una OTA no llegara
  a arrancar, la app no entra en un bucle de recargas.
- La pantalla se ve como mínimo ~3 s antes de recargar (la OTA ya está bajada y
  la recarga es casi instantánea, y si no la frase no se lee).
- **Salida a los 5 s.** Si pasados 5 s la pantalla sigue (mala conexión, recarga
  lenta), aparece «Cerrar y hacer más tarde» (`LATER_AFTER_MS` en
  `OTAUpdatingOverlay`; «atrás» de Android hace lo mismo). Cierra la pantalla,
  la descarga **sigue en segundo plano** pero **no recarga la app** por debajo
  de quien ya siguió con lo suyo: el update queda listo (`isReady`) y se aplica
  en la próxima vuelta del fondo o con la insignia de Home (que, si el flujo
  aún corre, vuelve a poner la pantalla). Antes de los 5 s no hay salida.

Para quien despliega: una OTA mala llega, por tanto, **sola y deprisa** al
siguiente arranque de cada dispositivo. Revísala en `preview` y, si sale mal, el
rollback de abajo es lo primero.

## Cuándo NO empujar a `production`

- **El commit necesita un binario nuevo** (paquete nativo, cambios en
  `app.json`/`app.config.ts`/`eas.json`/`patches/`/`plugins/`/`modules/`/
  `targets/`): `production` no se mueve hasta que **las tiendas tengan ya el
  binario**, o la gente recibe un bundle que su app no puede ejecutar. El
  commit lleva `[skip-ota]` y el `guard-native` de ambos workflows hace dos
  cosas: con `[skip-ota]` en el rango del push, **salta** la OTA; sin él y con
  diff nativo, **falla en rojo** (a propósito).
- **Ojo con el rango.** El guard mira todo el push. Si en el mismo push van un
  cambio nativo con `[skip-ota]` y un arreglo de JS urgente, **ninguno de los
  dos se publica**. Y el siguiente push JS-only sí publicará el bundle entero,
  incluido el JS que necesita lo nativo. Por eso lo nativo se mantiene fuera
  de `production` hasta que el binario esté en tiendas (o se sube la
  `runtimeVersion` con ese binario).
- `workflow_dispatch` manual (pestaña Actions) con `force` salta el guard:
  solo si sabes lo que haces.

## OTA a una versión vieja (parche en otro `runtimeVersion`)

Una OTA solo llega a los binarios con su mismo `runtimeVersion`, que se lee del
`app.json` del commit desde el que se publica. Para arreglar algo en una
versión vieja que sigue instalada (p. ej. 2.0.0) sin tocar la actual:

1. Rama `hotfix/ota-rt-<runtime>` desde el **último commit que esa versión
   recibió** (o, si nunca recibió OTA, uno anterior a cualquier paquete nativo
   que su binario no lleve). Solo el arreglo mínimo encima.
2. Actions → **OTA Production** → _Run workflow_ eligiendo **esa rama**. Se usa
   el workflow de esa rama, que publica al branch `production` de EAS con el
   runtime viejo: no afecta a los binarios actuales ni mueve la rama git
   `production`.
3. El binario viejo la baja al arrancar y la aplica en el siguiente arranque.

Precedente: 2026-11-07, enlace de la App Store roto. `hotfix/ota-rt-2.0.0`
(desde `ac39be15`, la última OTA de la 2.0.0) y `hotfix/ota-rt-2.5.0` (desde
`359ef3d1~1`, justo antes del afinador, que es nativo).

## Rollback: una OTA salió mala

Lo primero, **parar el sangrado en `production`**; el arreglo de fondo viene
después, por el flujo normal. Hay tres vías, de más a menos rápida. Los
comandos se ejecutan desde `` con sesión de EAS (`eas login`).

**1. `eas update:rollback` — la normal.** Republica el update anterior de la
rama (o, si no hay anterior, vuelve al bundle embebido en el binario):

```bash
eas update:list --branch production --limit 5     # localiza el group id malo
eas update:rollback <GROUP_ID_MALO> --message "Rollback de <qué>"
```

Requisitos de la CLI: el group indicado debe ser **el último** de su rama y
`runtimeVersion`. Para republicar uno concreto y no «el anterior», usa la vía 2.

**2. `eas update:republish` — volver a un update concreto.**

```bash
eas update:list --branch production --limit 10    # busca el group id bueno
eas update:republish --branch production --group <GROUP_ID_BUENO> \
  --message "Vuelta a <fecha/commit>"
```

Para probar antes en el canal tester, se puede republicar a `preview`:
`--group <id> --destination-branch preview`. Con `--rollout-percentage <1-100>`
solo llega a ese porcentaje de usuarios.

**3. Revertir en git (deja el repo coherente).** Si el commit malo ya está en
`production`:

```bash
git checkout production && git revert <sha-malo> && git push
```

Dispara `ota-production.yml` con el código anterior. Es más lento (pasa por
`verify`), pero el historial queda explicando qué pasó. Lo ideal es hacer 1 o 2
**ya** y 3 justo después, para que la rama deje de contener el commit malo.

Después del rollback: avisa al usuario, abre la causa (Sentry, si es un
crash) y no vuelvas a mergear a `production` hasta tener el arreglo probado en
`preview`. Un dispositivo se lleva la versión buena la próxima vez que
comprueba updates (al abrir la app); uno que ya no consigue arrancar depende de
las medidas anti-brick de expo-updates (volver al bundle anterior o al
embebido), así que no confíes en ellas: revierte rápido.

## Referencias

- Comandos exactos y flags: `eas update:rollback --help`,
  `eas update:republish --help`, `eas update:list --help` (comprobados con la
  `eas-cli@27.11.0` que fijan los workflows).
- Guard de cambios nativos y `[skip-ota]`: comentario de cabecera de
  `ota-production.yml`.
- Por qué el login, Sentry y Aptabase viajan en cada OTA (variables
  `EXPO_PUBLIC_*` horneadas en el bundle): comentarios de los dos workflows
  (la guía de build de agosto de 2026 es de MCM App, `mcmespana/mcmapp`).

## Canal alpha (probar las OTA de `preview` en una app de tienda)

Traído del «Laboratorio Alpha» de MCM App (`services/previewChannel.ts`,
`contexts/PreviewChannelContext.tsx`, `components/PreviewChannelSettings.tsx`).

- **Dónde**: Ajustes → mantener pulsada la versión del pie → «Canal alpha».
  Mientras está encendido el bloque se ve siempre y el pie dice «· alpha».
- **Cómo**: `Updates.setUpdateRequestHeadersOverride({'expo-channel-name':
  'preview'})`. Cambia la cabecera de la petición de updates en caliente y
  queda guardado en nativo, así que el chequeo del arranque ya va a
  `preview`. **No** necesita `disableAntiBrickingMeasures`; solo que la
  build declare `expo-channel-name` (EAS lo pone a partir del `channel` de
  `eas.json`, que lo tienen todos los perfiles). Si no, sale «Hace falta una
  build nueva».
- **Al encenderlo** busca y descarga lo último de `preview` y ofrece
  «Reiniciar». Al apagarlo vuelve al canal con el que se construyó el
  binario (tienda → `production`).
- En cada arranque se reconcilia el flag guardado con el override nativo
  (`syncChannelOverride`): un override colgado nunca deja a nadie atrapado
  en `preview`.
- **Ojo con la `runtimeVersion`**: el canal alpha solo recibe OTAs de
  `preview` con la misma `runtimeVersion` que el binario.

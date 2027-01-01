# CLAUDE.md — MCM Cantoral

> Orientación para agentes IA. Corto a propósito: lo demás está enlazado.

**MCM Cantoral** es la app del cantoral de MCM (Movimiento Consolación para
el Mundo) **sola**: estudiar, preparar repertorios, ensayar y **actuar en
directo** (seguir al maestro por la nube o por la wifi del coro), con modo
Navidad para los **Villancicos Solidarios** (19/12/2026). Nació el 21/11/2026
como copia con toda la historia de `mcmespana/mcmapp` (`main` @ `d4338986`):
ver [`docs/DIVERGENCIAS.md`](docs/DIVERGENCIAS.md).

**Stack:** Expo 58 · React Native 0.88 · React 19.3 · TypeScript · Firebase
RTDB (la misma base de datos que MCM App) · heroui-native · ChordSheetJS.
La app vive en la **raíz** del repo (en MCM App está en `mcm-app/`).

## Antes de tocar nada

1. **El plan**: [`docs/planes/fork-cantoral/README.md`](docs/planes/fork-cantoral/README.md)
   — decisiones D-01…D-23 ya contestadas: no se re-preguntan. Estado de cada
   fase en su §5.
2. **Lo que falta frente a la maqueta** (consola del maestro en iPad ★, Inicio
   de Navidad…): [`docs/planes/fork-cantoral/08-pendiente-vs-maqueta.md`](docs/planes/fork-cantoral/08-pendiente-vs-maqueta.md).
3. **Interfaz**: lee [`design.md`](design.md) (prescriptivo). Los tokens de
   `constants/theme.ts` mandan sobre todo lo demás. Las skills de Emil
   Kowalski ([`.claude/skills/README.md`](.claude/skills/README.md)) asesoran.
4. **Zona espejo** (la hoja de canción y la lógica compartida con MCM App):
   lista en [`docs/DIVERGENCIAS.md`](docs/DIVERGENCIAS.md) §2. Ahí se cambia
   pensando en las dos apps; cualquier novedad que valga para MCM App se
   apunta como fila 🟢 en §3.

## Comandos

```bash
npm start              # Servidor de desarrollo
npm run web            # Web
npm run lint           # ESLint + formato con oxfmt (0 errores y 0 warnings en todo el repo: docs/desarrollo/WARNINGS.md)
npm run format         # Formatea con oxfmt (.oxfmtrc.json; sustituye a Prettier)
npm test               # Jest
npx tsc --noEmit       # Typecheck (y `npm run typecheck:tests`)
npm run snapshot:cantoral  # Semilla del catálogo (antes de cada build y OTA)
```

Builds: **nunca** `npx eas-cli build` a pelo; `npm run eas:build:ios -- --profile …`
(limpian los symlinks de skills). El proyecto EAS es **nuevo**
(`mcmespana/mcmcantoral`, id en `app.json` → `extra.eas.projectId`; el de MCM
App es otro): ninguna OTA de aquí puede caer en MCM App.

## Reglas

1. **Datos**: las canciones, los coros, las playlists y los avisos van por la
   **web del editor** (`utils/webCatalog.ts`, `webChoirs.ts`,
   `services/songReports.ts`; Firebase, de reserva). De Firebase el fork **solo lee `songs/*`** (y las lecturas del domingo) y
   escribe únicamente en `songs/fallitos`, `songs/solicitudes`,
   `choirSessions/<clave>`, `choirs` (también los repertorios de evento
   convertidos desde la app, `12` §8), `playlistShares/<código>` y
   `montajes` (área técnica, `10`) (y lee `users/<uid>/isAdmin`, el admin
   por código, y `.info/connected`). Lo vigila
   `__tests__/firebaseNodesGuard.test.ts`. Las **reglas de Firebase y las
   Cloud Functions de MCM App son de `mcmapp`**: aquí no se despliegan reglas;
   las funciones propias van en `functions/` (codebase `cantoral`).
2. **Nada de pestañas ni FAB** (T-05): una pila con barras inferiores.
3. **Directo = cero toques para quien sigue y uno para quien dirige**;
   controles de directo ≥ 56 pt (`03-diseno-y-flujos.md` §1).
4. **Todo funciona sin red**: el catálogo vive en ficheros con semilla
   empaquetada (`services/catalog/`). Las pantallas leen del catálogo, nunca
   de Firebase ni de la web directamente.
5. **Una regla que se puede romper sin enterarse va en un test**, no en un
   documento.
6. **CHANGELOG.md**: entrada nueva arriba, `## YYYY-MM-DD HH:MM — Título`,
   para cambios de funcionalidad, datos, navegación o dependencias.
7. **OTA**: si un cambio lleva código nativo, `[skip-ota]` en el commit y una
   línea al final de la respuesta: `OTA: ❌ — requiere build nativo
   (paquetes: …). Commit con [skip-ota].` o `OTA: ✅ — solo JS.` Se trabaja en
   `main` y **en cada cosa se valora** si sale directa (`main` → `preview` →
   `production`, por avance rápido) o si se acumula en `preview` y se manda
   a `production` poco a poco, por tandas (usuario, 20/12/2026). Lo decide
   el agente, siempre que no haya nada nativo pendiente de build, y dice al
   acabar qué ha salido y adónde:
   [`docs/desarrollo/OTA.md`](docs/desarrollo/OTA.md) («Norma de ritmo»).
8. **Logging**: nunca `console.*`; `@/utils/logger`. Hápticas por
   `@/utils/haptics`. Importaciones con `@/`.
9. **No toques `.env.local`** (credenciales de Firebase).

## Dónde está cada cosa

| Qué                                     | Dónde                                                                                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rutas (una pila)                        | `app/` — `cancionero/` (categorías → lista → canción → pantalla completa), `cancion.tsx`, `coro.tsx`, `playlist.tsx` (puentes de enlaces)                     |
| Pantallas                               | `screens/`                                                                                                                                                    |
| Catálogo offline                        | `services/catalog/` + `hooks/useCatalog.ts`                                                                                                                   |
| Repertorios y bloques                   | `services/repertorios/`; qué se puede hacer con una playlist y cómo: `docs/planes/fork-cantoral/15`                                                           |
| Directo (protocolo, nube, wifi local)   | `services/live/`                                                                                                                                              |
| Configuración remota y modo Navidad     | `utils/cantoralConfig.ts` (`songs/cantoralConfig`)                                                                                                            |
| Hoja de canción (zona espejo)           | `utils/songSheet*.ts`, `utils/songDocument.ts`                                                                                                                |
| Área técnica (material y montaje)       | `services/montaje/`, `screens/Montaje*.tsx`, `components/montaje/` (`10` §0); el almacén sin red que comparte con mapeos e inventario, en `services/tecnica/` |
| Mapeo de direcciones (escenario ↔ mesa) | `services/mapeo/`, `screens/Mapeo*.tsx`, `components/mapeo/`, IA en `functions/mapeoIa.js` (`14`)                                                             |
| Tokens de diseño                        | `constants/theme.ts` (+ `constants/colors.ts` heredado)                                                                                                       |
| Funcionalidades heredadas               | `docs/funcionalidades/` (coros, hoja, arreglos, etiquetas, afinador, editor, enlaces, cantos del domingo)                                                     |
| Tareas pendientes                       | `TODO.md`                                                                                                                                                     |
| Ideas por definir («me sobran tokens»)  | `docs/planes/fork-cantoral/16-ideas-por-definir.md`                                                                                                           |

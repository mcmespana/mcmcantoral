# Prompt pendiente — repo del cantoral (`mcmespana/mcmapp-cantoral`)

> **Estado:** pendiente (escrito el 11/12/2026). Pegar tal cual en una sesión
> de Claude Code con el repo `mcmespana/mcmapp-cantoral`. Contexto en
> `mcmcantoral/docs/planes/fork-cantoral/12-playlists-y-eventos.md` (D-24).
> La app MCM Cantoral **ya lee** estos campos: no hace falta tocarla.

---

Lee `AGENTS.md` y `docs/VILLANCICOS_SOLIDARIOS.md` antes de empezar.

## Qué queremos

En la app MCM Cantoral los packs (`packs/*.json`, que `scripts/packs.py
publish` sube a Firebase `songs/packs/data`) se ven ahora como
**repertorios de un evento**, agrupados así: **Evento → Edición (año) →
Repertorios**, y cada evento es de un **coro**. Ejemplo: «Villancicos
Solidarios», del «Coro Consolación Castellón», con las ediciones 2025
(Edificio Hucha: Mañana 1-2, Tarde 1-4…) y 2026 (los ensayos y los bloques
de este año).

Hoy el evento es un texto libre (`"event": "Villancicos Solidarios 2025 ·
Edificio Hucha"`, `"Ensayo 1 - Villancicos Solidarios 2026 - Parte 1"`) y la
app lo deduce del texto. Queremos que el admin lo guarde con estructura y lo
publique, para que nunca dependa de cómo se escribió el título.

## Contrato de datos (lo que la app ya entiende)

Campos **opcionales** que se añaden a cada pack, en el repo y en lo
publicado (`publishable()`):

| Campo        | Tipo                                | Ejemplo                                    |
| ------------ | ----------------------------------- | ------------------------------------------ |
| `eventId`    | string (slug estable)               | `"villancicos-solidarios"`                 |
| `eventTitle` | string, sin año                     | `"Villancicos Solidarios"`                 |
| `year`       | número (edición)                    | `2026`                                     |
| `place`      | string                              | `"Edificio Hucha"`                         |
| `choir`      | `{ "id"?: string, "name": string }` | `{ "name": "Coro Consolación Castellón" }` |
| `order`      | número (orden en la edición)        | `1`                                        |

**Se mantiene `event`** (texto) tal cual: lo leen MCM App y las versiones
viejas de la app. Si el pack tiene `eventTitle` + `year`, `event` se compone
solo: `"{eventTitle} {year}"` y, si hay sitio, `" · {place}"`.

`choir.id`, si se pone, es la clave del coro en Firebase `/choirs` (la app
la usa para enlazar con el coro); si no se sabe, basta `name`.

## Qué hacer

1. **Catálogo de eventos** en el repo: `packs/eventos.json` con los eventos
   conocidos:

   ```json
   {
     "villancicos-solidarios": {
       "title": "Villancicos Solidarios",
       "choir": { "name": "Coro Consolación Castellón" },
       "editions": {
         "2025": { "place": "Edificio Hucha" },
         "2026": { "date": "2026-12-19" }
       }
     }
   }
   ```

   (La fecha de 2025 y el sitio de 2026 no están en el repo: pregúntalos al
   usuario o déjalos sin poner; no los inventes. La de 2026, el 19/12, sí es
   segura.) Que `list_slugs()` y
   lo que lee `packs/*.json` **ignoren** `eventos.json` (no es un pack).

2. **`scripts/packs.py`**:
   - `normalize()` acepta y valida `eventId` (slug `[a-z0-9-]+`),
     `eventTitle`, `year` (entero 2000-2100), `place`, `choir` (`name`
     obligatorio si viene; `id` opcional) y `order` (entero ≥ 0).
   - `publishable()` publica esos campos (y `event` compuesto si falta).
   - `importar-listado` gana `--evento-id` y `--año` (y rellena `eventTitle`,
     `place` y `choir` desde `packs/eventos.json`), con `order` según el
     orden del Word.
   - Tests en `scripts/test_packs.py`: normalizar, publicar con y sin los
     campos nuevos, `event` compuesto, `eventos.json` no es un pack.

3. **Migrar los packs que hay** (un commit aparte, revisable):
   - Los 11 `hucha-2025-*`: `eventId: villancicos-solidarios`, `eventTitle:
     Villancicos Solidarios`, `year: 2025`, `place: Edificio Hucha`, `choir`
     y `order` (Mañana 1-2, Tarde 1-4, Pack antiguo 1-4, Repertorio, en ese
     orden).
   - `pack-nuevo` («Ensayo 1 - Parte 1»): `eventId: villancicos-solidarios`,
     `year: 2026`, `order: 1`; renómbralo a un slug claro
     (`vs-2026-ensayo-1-parte-1`) **solo si** el usuario lo confirma: el
     slug es la clave en Firebase y MCM Panel puede tenerlo nombrado en
     `cantoralConfig.event.packs`.

4. **Admin (🎼 Packs, `scripts/admin/static/index.html` +
   `villancicos.js` + `villancicos_api.py`)**:
   - En el editor del pack, en vez del texto libre «Evento»: un selector de
     **evento** (del catálogo) y de **año** (sus ediciones, con «+ Nueva
     edición» que la añade a `eventos.json`), y un campo «Orden». El texto
     `event` se ve como vista previa, compuesto.
   - «+ Nuevo evento» (título, coro): lo añade a `eventos.json`.
   - La lista de packs, **agrupada por evento y año** (el año en curso
     primero; los anteriores plegados).
   - «Nuevo pack» dentro de una edición ya trae evento, año y el siguiente
     orden.
   - Tests de la API (`scripts/admin/test_villancicos_api.py`).

5. **No** publiques `songs/cantoralConfig` desde el puente de GitHub: se
   edita en Ajustes → App MCM Cantoral (D-19). Tampoco toques reglas de Firebase.

6. Documenta en `docs/VILLANCICOS_SOLIDARIOS.md` (§ packs) el catálogo de
   eventos y los campos nuevos, y en el CHANGELOG si el repo lo tiene.

Opcional, si sale fácil: publicar `start` (hora de inicio `HH:MM`) cuando
el pack la tenga; la app ya la lee para ordenar y para el atril.

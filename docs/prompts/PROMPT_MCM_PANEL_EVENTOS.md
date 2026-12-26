# Prompt hecho — MCM Panel (`mcmespana/mcmpanel`)

> **Estado:** hecho, no se vuelve a ejecutar. Desde el 27/12/2026 esto se edita
> en el editor del cantoral (Ajustes → App MCM Cantoral). Contexto en
> `mcmcantoral/docs/planes/fork-cantoral/12-playlists-y-eventos.md` (D-24).
> **MCM App no cambia**: su cantoral no enseña nada de esto. La app MCM
> Cantoral **ya lee** estos campos.
>
> Mejor después del prompt del repo del cantoral
> (`PROMPT_CANTORAL_EVENTOS.md`), que publica `eventId` y `year` en cada
> pack; sin él este selector funciona igual, deduciendo del texto `event`.

---

## Contexto

MCM Panel edita `songs/cantoralConfig/data` (sección «Cantoral», pestaña
Navidad). Ahí está `event`, el evento que la app MCM Cantoral pone delante en
modo Navidad:

```jsonc
"event": {
  "title": "Ensayos Villancicos Solidarios",
  "place": "…", "date": "2026-12-19",
  "packs": ["pack-nuevo"],          // ids de songs/packs/data, en orden
  "liveKey": "ensayos-2026", "liveTransport": "both", "leadPinHash": "…"
}
```

La app agrupa ahora los packs como **Evento → Edición (año) →
Repertorios**, y en Inicio enseña **solo los repertorios de la edición en
curso**. Para saber cuál es la edición en curso necesita, además de lo de
siempre:

| Campo nuevo en `event` | Tipo                                | Ejemplo                                    |
| ---------------------- | ----------------------------------- | ------------------------------------------ |
| `eventId`              | string                              | `"villancicos-solidarios"`                 |
| `year`                 | número                              | `2026`                                     |
| `choir`                | `{ "id"?: string, "name": string }` | `{ "name": "Coro Consolación Castellón" }` |

Con `eventId` + `year`, `packs` pasa a ser **opcional**: vacío = todos los
repertorios publicados de esa edición, en su `order`. Si `packs` nombra
alguno, manda ese orden (como hoy).

## Qué hacer

1. En el editor del evento (Cantoral → Navidad):
   - Un selector **Evento** con los eventos que hay en `songs/packs/data`
     (agrupa por `eventId`/`eventTitle` de cada pack; si un pack no los
     tiene, por el texto `event` sin año ni « · sitio») y la opción
     «Otro…» (texto libre → `eventId` = slug del título).
   - Un selector **Año** con los años de ese evento (`year` de los packs o
     el año del texto) y el año actual aunque aún no tenga packs.
   - **Coro**: desplegable de `/choirs` (guarda `{id, name}`) o texto libre
     (solo `name`).
   - **Repertorios**: por defecto «Todos los de {evento} {año}» (guarda
     `packs: []`); un interruptor «Elegir y ordenar» enseña la lista de los
     packs de esa edición para marcar y ordenar (guarda `packs: [...]`).
     Enseña cuántos hay y avisa si la edición no tiene ninguno («la app dirá
     que aún no hay repertorios de {año}»).
   - `title` se propone como «{evento} {año}» y se puede cambiar.
2. Al guardar, escribe `eventId`, `year` y `choir` junto a lo de siempre
   (`title`, `place`, `date`, `packs`, `liveKey`, `liveTransport`,
   `leadPinHash`) y sube `songs/cantoralConfig/updatedAt` como ya hace.
   **No borres campos que no conozcas** del nodo.
3. Vista previa: «En Inicio saldrá: {title} · {coro} — Repertorios {año}:
   …» con los nombres en orden.
4. Tests del editor (lo que el repo use) y entrada en su CHANGELOG.

No toques reglas de Firebase ni `songs/packs` (lo publica el repo del
cantoral).

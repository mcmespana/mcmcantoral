# Partes plegadas («Otras estrofas»)

Estrofas que existen pero no se suelen cantar (la «Aleluya» de Kairoi, el
«Niño lindo»). En la hoja salen **plegadas** tras una línea con su etiqueta;
se tocan y se abren.

## En el `.cho`: solo ChordPro estándar + una marca `x_`

```
{start_of_verse: label="Otras estrofas"}
{x_mcm_collapsed}
[Am]De mí no te au[E]sentes…

[Am]Adiós, tierno infa[E]nte…
{end_of_verse}
```

- `start_of_verse` con `label=` es ChordPro oficial: cualquier otro lector
  enseña esas estrofas como una estrofa más, con su etiqueta.
- `{x_mcm_collapsed}` es la marca de extensión. La especificación reserva las
  directivas `x_…` a usos propios y manda que los demás programas las ignoren
  **sin avisar** (https://www.chordpro.org/chordpro/chordpro-directives/,
  «Custom extensions»). Sin la marca, el bloque es una estrofa normal.
- Varias estrofas (separadas por líneas en blanco) caben en un mismo bloque:
  salen juntas en un solo plegable.

## Dónde se lee

`markFoldedEnvs` (`utils/songSheet.ts`, la llama `parseChordPro`) → `buildSheet`
(`SheetSection.fold`) → `renderSheetHtml` (`<details class="extra-fold">`).
El editor de canciones lo inserta con el atajo «Estrofas plegadas».

## Por qué no una directiva propia suelta

Decisión del usuario (12/12/2026): no inventar directivas que dejen las
canciones inservibles para otras herramientas. Pendiente de revisar el resto
(`{arr:}`, `{fuente:}`, `{subcategoria:}`, `{tags:`…): ver las notas del proyecto.

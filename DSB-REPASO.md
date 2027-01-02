# DSB-REPASO — repaso entero de la interfaz (14/12/2026)

Modo `todas`, flujo **completo** en cada sección: `dsb-repaso-pulido-emil`
(romper · animaciones · criterio; «saltos» y «móvil» no aplican: app nativa) →
`dsb-repaso-antislop` → `dsb-repaso-detalles`. Manda `design.md` y, sobre él,
`constants/theme.ts`.

Rama: `claude/confident-wozniak-cbv1yy` (la de la sesión, en vez de
`dsb/repaso-…`). Entre sección y sección: `tsc`, `lint`, `jest`.

Capturas: web de Expo con Firebase falso (sin `.env.local`), 390×844, oscuro y
claro. Lo que solo se ve en iOS/Android (hojas del sistema, vidrio) se revisa
leyendo el código.

## Checklist

- [x] 1. Base compartida — `components/ui/*`, `BottomSheet`, `ContextMenuSheet`
- [x] 2. Inicio — `CategoriesScreen`, `components/home/`, onboarding (acdd877 c65dccf e71cd8e 94797d3)
- [x] 3. Lista de canciones — `SongListScreen`, `SongListItem`, `screens/song-list/` (aadfd3d de4f0e9 aa60e22 a7ece40 9fb98f8 2bf0db4)
- [x] 4. Atril — `SongDetailScreen`, `components/song-detail/`, `SongDisplay`, `SongControls`, hojas de tono y letra (ce27ed8 f8bd368 1829225 531c1a6)
- [x] 5. Pantalla completa — `SongFullscreenScreen` (50d9c3b fd4d65d 5a0d5c9 e6bde17)
- [x] 6. Directo — `components/live/` (d5f27b5 3f0a600 183d5c9)
- [x] 7. Playlists — `SelectedSongsScreen`, `Repertorios*`, `components/playlist/`, `SongReorderScreen` (edd9f74 c2fb4aa db056b6 d3beb8d)
- [x] 8. Domingo — `SundaySongsScreen`, `components/song-sunday/` (la pantalla de antes, sin cambios; la nueva, con `PickSongScreen` y la hoja de lecturas, repasada entera el 02/01/2027)
- [x] 9. Afinador — `TunerScreen`, `components/tuner/`
- [x] 10. Editor — `SongEditorScreen`, `components/song-editor/` (d43bf32 5fd35f7 685993d 6785c3a)
- [x] 11. Área técnica — `Tecnica`, `Montaje*`, `Evento`, `EquipoBase`, `Lugares`, `Pruebas`, `Inventario`, `Ficha`, `Alta`, `Revisar` (8dea27e 750b615 3818722 0517ffa; Alta y Revisar, solo por encima)
- [x] 12. Resto — `PublicLyricsScreen`, `AjustesSheet`, pantallas de sistema, `CommandPalette`, apuntes, medios, etiquetas (letra pública «Seguimos buscando…», Ajustes, aviso de error; apuntes/medios/etiquetas escaneados sin cambios: el reproductor es oscuro a propósito)

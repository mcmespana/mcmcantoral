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
- [ ] 2. Inicio — `CategoriesScreen`, `components/home/`, onboarding
- [ ] 3. Lista de canciones — `SongListScreen`, `SongListItem`, `screens/song-list/`
- [ ] 4. Atril — `SongDetailScreen`, `components/song-detail/`, `SongDisplay`, `SongControls`, hojas de tono y letra
- [ ] 5. Pantalla completa — `SongFullscreenScreen`
- [ ] 6. Directo — `components/live/`
- [ ] 7. Playlists — `SelectedSongsScreen`, `Repertorios*`, `components/playlist/`, `SongReorderScreen`
- [x] 8. Domingo — `SundaySongsScreen`, `components/song-sunday/` (revisado, sin cambios)
- [x] 9. Afinador — `TunerScreen`, `components/tuner/`
- [ ] 10. Editor — `SongEditorScreen`, `components/song-editor/`
- [ ] 11. Área técnica — `Tecnica`, `Montaje*`, `Evento`, `EquipoBase`, `Lugares`, `Pruebas`, `Inventario`, `Ficha`, `Alta`, `Revisar`
- [ ] 12. Resto — `PublicLyricsScreen`, `AjustesSheet`, pantallas de sistema, `CommandPalette`, apuntes, medios, etiquetas

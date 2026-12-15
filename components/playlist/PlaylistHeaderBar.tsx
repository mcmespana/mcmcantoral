/**
 * Cabecera del resumen de la playlist: la banda del directo, cuenta de
 * canciones, **estado de sincronización con el coro** y el conmutador
 * «En orden / Por categoría».
 *
 * Lo del domingo (lecturas, cantos propuestos) y el historial del coro NO van
 * aquí: se comían una fila entera encima de las canciones y los usa poca
 * gente. Viven en el menú ⋯ (sección «Domingo» y «Mi coro»); aquí solo queda
 * la leyenda de los puntos cuando el historial está encendido.
 *
 * El estado es la parte nueva y la que más preguntas quita de encima: dice si
 * lo que ves es lo que hay subido («guardada en X») o si has tocado algo desde
 * entonces («cambios sin guardar»), y al tocarlo lleva directo a guardar. Antes
 * solo se veía un código de 4 dígitos, que no contaba ninguna de las dos cosas.
 *
 * Va memoizada porque la pantalla se re-renderiza en cada cambio de la
 * selección y esta cabecera solo depende de sus props.
 */
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import SegmentedControl, {
  type SegmentedOption,
} from '@/components/ui/SegmentedControl';
import { useTheme } from '@/hooks/useTheme';
import LiveBanner from '@/components/live/LiveBanner';
import { SungLegend } from '@/components/playlist/SungDots';
import type { SelectedSongsStyles } from '@/components/playlist/selectedSongsStyles';
import type { PlaylistLink } from '@/hooks/usePlaylistLink';
import { formatRelativeDate } from '@/utils/playlistSync';
import { useListVocab } from '@/hooks/useListVocab';

export type ViewMode = 'category' | 'manual';

/** «En orden» primero: es el de serie y donde se reordena. */
const VIEW_OPTIONS: SegmentedOption<ViewMode>[] = [
  { value: 'manual', label: 'En orden' },
  { value: 'category', label: 'Por categoría' },
];

export interface PlaylistHeaderBarProps {
  visibleCount: number;
  /** Enlace con la copia en la nube, si la playlist viene de/ha ido a un coro. */
  link: PlaylistLink | null;
  /** ¿Coincide lo que ves con lo subido? */
  isSynced: boolean;
  onPressStatus: () => void;
  onClear: () => void;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  styles: SelectedSongsStyles;
  /** Historial del coro encendido: los puntos necesitan su leyenda. */
  showSungLegend: boolean;
}

export const PlaylistHeaderBar = React.memo(function PlaylistHeaderBar({
  visibleCount,
  link,
  isSynced,
  onPressStatus,
  onClear,
  viewMode,
  setViewMode,
  styles,
  showSungLegend,
}: PlaylistHeaderBarProps) {
  const t = useTheme();
  const v = useListVocab();
  const statusLabel = link
    ? isSynced
      ? `${link.choirName ? `${v.saved} en ${link.choirName}` : v.saved}${
          link.syncedAt ? ` · ${formatRelativeDate(link.syncedAt)}` : ''
        }`
      : `Cambios sin guardar en «${link.name ?? link.code}»`
    : null;

  // Tres filas y no una: con el contador, «Vaciar», el estado y el
  // conmutador en la misma línea, en un iPhone normal el contador se partía en
  // dos («9 / CANCIONES») y el estado —lo que más importa saber— se quedaba en
  // «Cambios s…». Ahora el estado tiene la fila entera y el conmutador también.
  return (
    <View>
      <LiveBanner />
      <View style={styles.summaryRow}>
        <Text style={styles.selectionCount} numberOfLines={1}>
          {visibleCount} {visibleCount === 1 ? 'canción' : 'canciones'}
        </Text>
        {visibleCount > 0 ? (
          <Pressable
            onPress={onClear}
            style={({ pressed }) => [
              styles.clearBtn,
              pressed && styles.clearBtnPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Vaciar ${v.theOne}`}
          >
            <MaterialIcons name="delete-sweep" size={18} color={t.icon} />
            <Text style={styles.clearBtnText}>Vaciar</Text>
          </Pressable>
        ) : null}
      </View>
      {statusLabel ? (
        <Pressable
          onPress={onPressStatus}
          style={({ pressed }) => [
            styles.statusRow,
            pressed && styles.statusRowPressed,
          ]}
          accessibilityRole="button"
          accessibilityHint="Abre las opciones para guardar en el coro"
        >
          <MaterialIcons
            name={isSynced ? 'cloud-done' : 'edit-note'}
            size={18}
            style={[styles.subInfo, !isSynced && styles.subInfoDirty]}
          />
          <Text
            style={[
              styles.subInfo,
              styles.statusText,
              !isSynced && styles.subInfoDirty,
            ]}
            numberOfLines={2}
          >
            {statusLabel}
          </Text>
          {!isSynced ? (
            <Text style={[styles.subInfo, styles.statusAction]}>Guardar</Text>
          ) : null}
        </Pressable>
      ) : null}
      {showSungLegend ? (
        <View style={styles.legendRow}>
          <SungLegend />
        </View>
      ) : null}
      {visibleCount > 1 ? (
        <View style={styles.viewToggleRow}>
          <SegmentedControl
            options={VIEW_OPTIONS}
            value={viewMode}
            onChange={setViewMode}
            style={styles.viewToggleTrack}
            accessibilityLabel="Cómo ver la lista"
          />
        </View>
      ) : null}
    </View>
  );
});

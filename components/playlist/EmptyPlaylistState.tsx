/**
 * La selección vacía. Lo primero, traerse la playlist del coro; debajo,
 * código y archivo, y al final, para quien elige los cantos, los del domingo.
 * Con scroll por si la letra es grande. Sacado de `SelectedSongsScreen`.
 */
import React from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import SundaySongsButton from '@/components/playlist/SundaySongsButton';
import type { SelectedSongsStyles } from '@/components/playlist/selectedSongsStyles';
import { themeColors } from '@/constants/colors';

export interface EmptyPlaylistStateProps {
  styles: SelectedSongsStyles;
  isDark: boolean;
  /** Hueco de la barra inferior (se le suman 20). */
  bottomPadding: number;
  /** El coro guardado, si hay. */
  myChoir: { name: string } | null | undefined;
  onOpenChoir: () => void;
  onEnterCode: () => void;
  onImportFile: () => void;
}

export default function EmptyPlaylistState({
  styles,
  isDark,
  bottomPadding,
  myChoir,
  onOpenChoir,
  onEnterCode,
  onImportFile,
}: EmptyPlaylistStateProps) {
  return (
    <ScrollView
      style={styles.emptyScroll}
      contentContainerStyle={[
        styles.emptyContainer,
        styles.emptyScrollContent,
        { paddingBottom: bottomPadding + 20 },
      ]}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.emptyContent}>
        <View style={styles.emptyIconContainer}>
          <MaterialIcons
            name="queue-music"
            size={40}
            color={themeColors(isDark).textMuted}
          />
        </View>
        <Text style={styles.emptyTitle}>Sin canciones seleccionadas</Text>
        <Text style={styles.emptyDescription}>
          {Platform.OS === 'web'
            ? 'Pulsa el + de una canción en el cantoral, o haz clic derecho sobre ella.'
            : 'Desliza una canción hacia la izquierda o usa el + al abrirla.'}
        </Text>
      </View>
      <View style={{ gap: 10 }}>
        {/* Con la lista vacía, lo que quiere casi todo el mundo es traerse la
            del coro: va la primera, destacada y sin pedir ningún código. */}
        <AppPrimaryButton
          icon="groups"
          label={
            myChoir
              ? `Traer la playlist de ${myChoir.name}`
              : 'Elegir mi coro e importar'
          }
          onPress={onOpenChoir}
        />
        <PressableFeedback onPress={onEnterCode} style={styles.importButton}>
          <PressableFeedback.Highlight />
          <MaterialIcons
            name="pin"
            size={20}
            color={themeColors(isDark).link}
          />
          <Text style={styles.importButtonText}>Tengo un código o un QR</Text>
        </PressableFeedback>
        <PressableFeedback onPress={onImportFile} style={styles.importButton}>
          <PressableFeedback.Highlight />
          <MaterialIcons
            name="file-download"
            size={20}
            color={themeColors(isDark).link}
          />
          <Text style={styles.importButtonText}>Importar desde archivo</Text>
        </PressableFeedback>
        {/* Para quien elige los cantos: discreto y al final. */}
        <View style={styles.emptySunday}>
          <SundaySongsButton />
        </View>
      </View>
    </ScrollView>
  );
}

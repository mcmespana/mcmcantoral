import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { IconSymbol } from '@/components/ui/IconSymbol';
import { SwipeColors } from '@/constants/colors';
import spacing from '@/constants/spacing';

// Apple iOS system green — used as a "selected/done" tint inside the
// add/remove song button. Not part of the MCM brand palette: it's an
// intentional native iOS convention preserved for visual consistency.
const APPLE_SYSTEM_GREEN = SwipeColors.add;

const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

/**
 * Los botones de la cabecera de una canción: multimedia (si tiene algo que
 * ver o leer) y añadir/quitar de tu playlist. Lo que hace cada uno lo pone
 * la pantalla (`screens/SongDetailScreen.tsx`).
 */
export default function SongHeaderActions({
  color,
  hasMedia,
  isSelected,
  onMedia,
  onToggleSelected,
}: {
  /** El mismo color que el «atrás» de la cabecera. */
  color: string;
  hasMedia: boolean;
  isSelected: boolean;
  onMedia: () => void;
  onToggleSelected: () => void;
}) {
  return (
    <View style={styles.row}>
      {hasMedia && (
        <TouchableOpacity
          onPress={onMedia}
          hitSlop={HIT_SLOP}
          style={styles.btn}
          accessibilityLabel="Multimedia y ficha"
        >
          <MaterialIcons name="ondemand-video" size={22} color={color} />
        </TouchableOpacity>
      )}
      <TouchableOpacity
        onPress={onToggleSelected}
        hitSlop={HIT_SLOP}
        style={styles.btn}
        accessibilityLabel={
          isSelected ? 'Quitar de tu playlist' : 'Añadir a tu playlist'
        }
      >
        <IconSymbol
          name={isSelected ? 'checkmark.circle.fill' : 'plus.circle'}
          size={24}
          // El estado ya lo dice la forma (✓ relleno frente a +). El verde de
          // iOS no se lee sobre la barra amarilla de Android/web.
          color={
            isSelected && Platform.OS === 'ios' ? APPLE_SYSTEM_GREEN : color
          }
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  // Separados más que lo que suman sus `hitSlop` (2 × 10): las zonas de
  // toque no se pisan.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    // En la web nadie le pone margen: el «+» salía pegado al borde.
    marginRight: Platform.OS === 'web' ? spacing.sm : 0,
  },
  btn: { paddingHorizontal: spacing.xs, paddingVertical: spacing.xs },
});

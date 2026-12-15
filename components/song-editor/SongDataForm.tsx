/**
 * La pestaña «Datos» del editor de canciones: título, autor, tono, cejilla,
 * categoría (si es nueva) y, al editar, la ficha y lo multimedia.
 */
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import LinksField from '@/components/song-editor/LinksField';
import AppTextField from '@/components/ui/AppTextField';
import { MaterialIcons } from '@/components/ui/icons';
import { themeColors } from '@/constants/colors';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useTheme } from '@/hooks/useTheme';
import type { EditorStatus } from '@/services/songEditorService';
import { h } from '@/utils/haptics';
import { normalizeTags, type SongSnapshot } from '@/utils/songEditor';
import { cleanSongTitle } from '@/utils/songUtils';

/** Chips de 36: 4 más arriba y abajo para llegar a los 44 de toque. */
const CHIP_SLOP = { top: spacing.xs, bottom: spacing.xs };

export default function SongDataForm({
  draft,
  set,
  isNew,
  status,
  category,
  onCategory,
  showTitleError,
  tagsText,
  onTagsText,
}: {
  draft: SongSnapshot;
  set: <K extends keyof SongSnapshot>(k: K, v: SongSnapshot[K]) => void;
  isNew: boolean;
  /** `undefined` mientras se pregunta; `null` si el cantoral no contesta. */
  status: EditorStatus | null | undefined;
  category: string | null;
  onCategory: (key: string) => void;
  /** Se intentó guardar sin título: el campo se marca en rojo. */
  showTitleError: boolean;
  tagsText: string | null;
  onTagsText: (text: string) => void;
}) {
  const theme = themeColors(useColorScheme() === 'dark');
  const roles = useTheme();
  return (
    <View style={styles.form}>
      <Field label="Título">
        <AppTextField
          value={draft.title}
          onChangeText={(v) => set('title', v)}
          accentColor={theme.link}
          error={showTitleError && !draft.title.trim()}
        />
      </Field>
      <Field label="Autor">
        <AppTextField
          value={draft.author}
          onChangeText={(v) => set('author', v)}
          accentColor={theme.link}
        />
      </Field>
      <View style={styles.pair}>
        <Field label="Tono" style={styles.flex}>
          <AppTextField
            value={draft.key}
            onChangeText={(v) => set('key', v)}
            placeholder="C, Am, F#m…"
            autoCapitalize="characters"
            autoCorrect={false}
            accentColor={theme.link}
          />
        </Field>
        <Field label="Cejilla">
          <View style={styles.stepper}>
            <StepBtn
              icon="remove"
              label="Menos cejilla"
              disabled={draft.capo <= 0}
              onPress={() => set('capo', Math.max(0, draft.capo - 1))}
            />
            <Text
              style={[styles.capo, { color: theme.text }]}
              accessibilityLabel={
                draft.capo ? `Cejilla ${draft.capo}` : 'Sin cejilla'
              }
            >
              {draft.capo}
            </Text>
            <StepBtn
              icon="add"
              label="Más cejilla"
              disabled={draft.capo >= 11}
              onPress={() => set('capo', Math.min(11, draft.capo + 1))}
            />
          </View>
        </Field>
      </View>
      {isNew && (
        <Field label="Categoría">
          {status?.categories.length ? (
            <View style={styles.cats} accessibilityRole="radiogroup">
              {status.categories.map((c) => {
                const on = c.key === category;
                return (
                  <PressableFeedback
                    key={c.key}
                    onPress={() => {
                      h.select();
                      onCategory(c.key);
                    }}
                    hitSlop={CHIP_SLOP}
                    style={[
                      styles.cat,
                      {
                        backgroundColor: on
                          ? roles.accentSoft
                          : theme.backgroundSunken,
                        borderColor: on ? roles.accent : 'transparent',
                      },
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                  >
                    <Text
                      style={[
                        styles.catText,
                        { color: on ? roles.accentText : theme.text },
                      ]}
                    >
                      {cleanSongTitle(c.title)}
                    </Text>
                  </PressableFeedback>
                );
              })}
            </View>
          ) : status === undefined ? (
            <ActivityIndicator
              color={theme.textSecondary}
              style={styles.catsLoading}
            />
          ) : (
            <Text style={[styles.hint, { color: theme.textSecondary }]}>
              El cantoral no contesta: sin categoría no se puede crear todavía.
            </Text>
          )}
        </Field>
      )}
      <Field label="Nota de la canción">
        <AppTextField
          value={draft.info}
          onChangeText={(v) => set('info', v)}
          multiline
          accentColor={theme.link}
        />
      </Field>

      {!isNew && (
        <>
          <Text style={[styles.section, { color: theme.textSecondary }]}>
            Ficha y multimedia
          </Text>
          <Field label="Álbum">
            <AppTextField
              value={draft.album}
              onChangeText={(v) => set('album', v)}
              accentColor={theme.link}
            />
          </Field>
          <View style={styles.pair}>
            <Field label="Ritmo" style={styles.flex}>
              <AppTextField
                value={draft.rhythm}
                onChangeText={(v) => set('rhythm', v)}
                placeholder="4x4"
                accentColor={theme.link}
              />
            </Field>
            <Field label="Tiempo litúrgico" style={styles.flex}>
              <AppTextField
                value={draft.liturgicalTime}
                onChangeText={(v) => set('liturgicalTime', v)}
                accentColor={theme.link}
              />
            </Field>
          </View>
          <Field label="Fuente">
            <AppTextField
              value={draft.source}
              onChangeText={(v) => set('source', v)}
              autoCapitalize="none"
              accentColor={theme.link}
            />
          </Field>
          <Field label="Vídeo principal (YouTube)">
            <AppTextField
              value={draft.videoEmbed}
              onChangeText={(v) => set('videoEmbed', v)}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              accentColor={theme.link}
            />
          </Field>
          <LinksField
            title="Más vídeos"
            links={draft.youtubeLinks}
            onChange={(v) => set('youtubeLinks', v)}
          />
          <LinksField
            title="Audios"
            links={draft.audioLinks}
            onChange={(v) => set('audioLinks', v)}
          />
          <LinksField
            title="Spotify"
            links={draft.spotifyLinks}
            onChange={(v) => set('spotifyLinks', v)}
          />
          <LinksField
            title="Partituras y documentos (Drive)"
            links={draft.driveLinks}
            onChange={(v) => set('driveLinks', v)}
          />
          <LinksField
            title="Otros enlaces"
            links={draft.otherLinks}
            onChange={(v) => set('otherLinks', v)}
          />
          <Field label="Etiquetas (separadas por comas)">
            <AppTextField
              value={tagsText ?? draft.tags.join(', ')}
              onChangeText={(v) => {
                onTagsText(v);
                set('tags', normalizeTags(v));
              }}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="adviento, misa-joven"
              accentColor={theme.link}
            />
          </Field>
        </>
      )}
    </View>
  );
}

function Field({
  label,
  children,
  style,
}: {
  label: string;
  children: React.ReactNode;
  style?: object;
}) {
  const theme = themeColors(useColorScheme() === 'dark');
  return (
    <View style={[styles.field, style]}>
      <Text style={[styles.label, { color: theme.textSecondary }]}>
        {label}
      </Text>
      {children}
    </View>
  );
}

function StepBtn({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: 'add' | 'remove';
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const theme = themeColors(useColorScheme() === 'dark');
  return (
    <PressableFeedback
      onPress={() => {
        h.select();
        onPress();
      }}
      isDisabled={disabled}
      style={[
        styles.stepBtn,
        { backgroundColor: theme.backgroundSunken },
        disabled && styles.disabled,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
    >
      <MaterialIcons name={icon} size={20} color={theme.text} />
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  disabled: { opacity: 0.35 },
  hint: { ...typography.caption },
  form: { gap: spacing.md },
  field: { gap: spacing.xs },
  label: { ...typography.caption, fontWeight: '600' },
  pair: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capo: {
    ...typography.h3,
    minWidth: 28,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  cats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cat: {
    minHeight: 36,
    paddingHorizontal: spacing.md - spacing.xs,
    borderRadius: radii.pillFull,
    borderWidth: 1,
    justifyContent: 'center',
  },
  catsLoading: { alignSelf: 'flex-start' },
  catText: { ...typography.caption, fontWeight: '600' },
  section: { ...typography.sectionLabel, marginTop: spacing.md },
});

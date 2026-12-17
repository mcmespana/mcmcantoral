/**
 * Los mapeos de direcciones (`14-mapeo-de-direcciones.md`): los de cada
 * montaje y los sueltos, con cómo van. Se importan de Google Docs (o de un
 * CSV, o pegados); los archivados, abajo y plegados.
 */
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableFeedback } from 'heroui-native';
import TechGate from '@/components/montaje/KeyPrompt';
import { SyncLine } from '@/components/inventario/parts';
import BottomBar, { BOTTOM_BAR_SPACE } from '@/components/ui/BottomBar';
import EmptyState from '@/components/ui/EmptyState';
import ContextMenuSheet, {
  type ContextMenuAction,
} from '@/components/ContextMenuSheet';
import { MaterialIcons } from '@/components/ui/icons';
import MapeoCard from '@/components/mapeo/MapeoCard';
import ImportarMapeoSheet from '@/components/mapeo/ImportarMapeoSheet';
import MapeoFormSheet from '@/components/mapeo/MapeoFormSheet';
import { useTheme } from '@/hooks/useTheme';
import { useMapeoPreload, useMapeoSemilla, useMapeos } from '@/hooks/useMapeos';
import { useMontajes } from '@/hooks/useMontajes';
import type { MapeoMeta } from '@/services/mapeo';
import { confirmAsync } from '@/utils/confirmDialog';
import { openCantoral } from '@/utils/cantoralNavigation';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export default function MapeosScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Mapeos de direcciones' }} />
      <TechGate>
        <MapeosList />
      </TechGate>
    </>
  );
}

function MapeosList() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  useMapeoSemilla();
  const store = useMapeos();
  const montajes = useMontajes();
  const eventos = montajes.active.filter((m) => m.kind !== 'fija');
  const [importOpen, setImportOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<MapeoMeta | null>(null);
  const [dupFrom, setDupFrom] = useState<MapeoMeta | null>(null);
  // Para copiar hace falta el contenido, no solo la ficha: se baja mientras
  // se rellena el formulario (si no, «Duplicar» no hacía nada).
  useMapeoPreload(dupFrom?.id);
  const [showArchived, setShowArchived] = useState(false);

  const open = (id: string) => openCantoral('Mapeo', { id });
  const tituloMontaje = (id?: string) =>
    id
      ? [...montajes.active, ...montajes.archived].find((m) => m.id === id)
          ?.title
      : undefined;

  // Por montaje (el suyo como título) y los sueltos al final.
  const grupos = new Map<string, MapeoMeta[]>();
  for (const m of store.active) {
    const k = m.montaje && tituloMontaje(m.montaje) ? m.montaje : '';
    grupos.set(k, [...(grupos.get(k) ?? []), m]);
  }
  const orden = [...grupos.keys()].sort((a, b) => Number(!a) - Number(!b));

  const menuActions: ContextMenuAction[] = menuFor
    ? [
        {
          key: 'dup',
          label: 'Duplicar (para otro año)',
          icon: 'content-copy',
          onPress: () => setDupFrom(menuFor),
        },
        ...(menuFor.montaje
          ? [
              {
                key: 'montaje',
                label: 'Abrir su montaje',
                icon: 'construction' as const,
                onPress: () => openCantoral('Montaje', { id: menuFor.montaje }),
              },
            ]
          : []),
        menuFor.archived
          ? {
              key: 'unarchive',
              label: 'Sacar del archivo',
              icon: 'unarchive',
              onPress: () => store.setArchived(menuFor.id, false),
            }
          : {
              key: 'archive',
              label: 'Archivar',
              icon: 'archive',
              onPress: () => store.setArchived(menuFor.id, true),
            },
        {
          key: 'delete',
          label: 'Borrar',
          icon: 'delete-outline',
          destructive: true,
          onPress: () => {
            const m = menuFor;
            void confirmAsync({
              title: `¿Borrar «${m.title}»?`,
              message:
                'Se borra para todo el equipo, con sus marcas y notas. Si es para el año que viene, mejor archívalo.',
              confirmLabel: 'Borrar',
              destructive: true,
            }).then((ok) => {
              if (!ok) return;
              h.remove();
              store.remove(m.id);
            });
          },
        },
      ]
    : [];

  const card = (m: MapeoMeta) => (
    <MapeoCard
      key={m.id}
      m={m}
      onPress={() => open(m.id)}
      onLongPress={() => {
        h.menuOpen();
        setMenuFor(m);
      }}
    />
  );

  return (
    <View style={styles.screen}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: BOTTOM_BAR_SPACE + insets.bottom + spacing.lg },
        ]}
      >
        <SyncLine online={store.online} pending={store.pending} />
        <Text style={styles.intro}>
          Qué se enchufa en cada canal de la caja, por dónde entra a la mesa y
          en qué fader está; y quién lo ha conectado y probado.
        </Text>
        {store.active.length === 0 ? (
          <EmptyState
            icon="cable"
            title="Aún no hay mapeos"
            subtitle="Impórtalo del documento de Google Docs (Archivo → Descargar → Markdown) y se ve por mesa, por escenario y canal a canal."
          />
        ) : (
          orden.map((k) => (
            <View key={k || 'suelto'} style={styles.group}>
              <Text style={styles.section}>
                {k ? tituloMontaje(k) : 'Sueltos'}
              </Text>
              {grupos.get(k)?.map(card)}
            </View>
          ))
        )}

        {store.archived.length ? (
          <>
            <PressableFeedback
              onPress={() => setShowArchived((v) => !v)}
              style={styles.archHead}
              accessibilityRole="button"
              accessibilityState={{ expanded: showArchived }}
            >
              <PressableFeedback.Highlight />
              <Text style={styles.archText}>
                Archivados ({store.archived.length})
              </Text>
              <MaterialIcons
                name={showArchived ? 'expand-less' : 'expand-more'}
                size={22}
                color={t.textSecondary}
              />
            </PressableFeedback>
            {showArchived ? store.archived.map(card) : null}
          </>
        ) : null}
      </ScrollView>

      <BottomBar
        items={[
          {
            key: 'import',
            icon: 'upload-file',
            label: 'Importar un mapeo',
            primary: true,
            showLabel: true,
            live: true,
            onPress: () => setImportOpen(true),
          },
        ]}
      />

      <ImportarMapeoSheet
        visible={importOpen}
        onClose={() => setImportOpen(false)}
        montajes={eventos}
        onImport={(v) => {
          const m = v.montaje
            ? eventos.find((x) => x.id === v.montaje)
            : undefined;
          const id = store.create(
            {
              title: v.title,
              date: m?.date,
              place: m?.place,
              montaje: v.montaje,
              fuente: v.fuente,
            },
            v.doc,
          );
          setImportOpen(false);
          if (v.conIa && store.online) store.revisarConIa(id);
          openCantoral('Mapeo', { id, vista: 'revisar' });
        }}
      />
      <MapeoFormSheet
        visible={!!dupFrom}
        onClose={() => setDupFrom(null)}
        mode="dup"
        meta={dupFrom ?? undefined}
        montajes={eventos}
        onSave={(v) => {
          if (!dupFrom) return;
          const from = dupFrom;
          const id = store.duplicate(from.id, v);
          setDupFrom(null);
          if (id) {
            h.success();
            open(id);
            return;
          }
          h.error();
          void confirmAsync({
            title: 'Aún no se puede copiar',
            message: `«${from.title}» no está en este dispositivo. Ábrelo una vez con conexión y vuelve a duplicarlo.`,
            confirmLabel: 'Abrirlo',
          }).then((ok) => ok && open(from.id));
        }}
      />
      <ContextMenuSheet
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        title={menuFor?.title}
        actions={menuActions}
      />
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    content: {
      padding: spacing.md,
      gap: spacing.sm,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    intro: { ...typography.subhead, color: t.textSecondary },
    group: { gap: spacing.sm },
    section: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.md,
    },
    archHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 44,
      marginTop: spacing.lg,
      overflow: 'hidden',
    },
    archText: { ...typography.sectionLabel, color: t.textSecondary },
  });

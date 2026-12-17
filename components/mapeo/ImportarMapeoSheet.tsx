/**
 * Importar un mapeo de direcciones (`14-mapeo-de-direcciones.md` §3).
 *
 * Lo mejor: en Google Docs, **Archivo → Descargar → Markdown (.md)** y
 * elegir el fichero aquí; también vale pegar el enlace del documento (si
 * está compartido con «cualquiera con el enlace»), pegar la tabla copiada
 * de Docs o de una hoja de cálculo, un CSV o un HTML.
 *
 * Antes de importar se ve lo que ha entendido: secciones, canales y lo que
 * no cuadra (la revisión de la app). Al volver a importar uno que ya existe,
 * se guardan las marcas de los canales que siguen igual.
 */
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { MaterialIcons } from '@/components/ui/icons';
import { Choice } from '@/components/inventario/parts';
import SheetScrollView from '@/components/sheet/sheetScroll';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  esLibre,
  exportGoogleDoc,
  idGoogleDoc,
  leerMapeo,
  revisar,
  tituloDeFichero,
  type Contenido,
} from '@/services/mapeo';
import type { MontajeMeta } from '@/services/montaje';
import { pickTextFile } from '@/utils/montajeShare';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import { NIVEL_ICON, mono, nivelTono } from './parts';

export interface Importado {
  doc: Contenido;
  title: string;
  montaje?: string;
  fuente?: string;
  /** Pedir también la revisión con IA nada más importar. */
  conIa: boolean;
}

const EJEMPLO = `| Nº | Origen | Canal Manguera | Canal Mesa | Medio | DCA |
| :---- | :---- | :---- | :---- | :---- | :---- |
| 1 | Unidireccional 1 (Chico 1\\) | D1 | IP21 | Shure SM58 | 5 |`;

export default function ImportarMapeoSheet({
  visible,
  onClose,
  reemplazando,
  montajes,
  montajeInicial,
  onImport,
}: {
  visible: boolean;
  onClose: () => void;
  /** Volver a importar en uno que ya existe (su título). */
  reemplazando?: string;
  /** Para vincularlo a un montaje (los activos). */
  montajes: MontajeMeta[];
  montajeInicial?: string;
  onImport: (v: Importado) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const { height } = useWindowDimensions();
  const [text, setText] = useState('');
  const [fuente, setFuente] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [titleTouched, setTitleTouched] = useState(false);
  const [link, setLink] = useState('');
  const [montaje, setMontaje] = useState<string | undefined>(montajeInicial);
  const [conIa, setConIa] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setText('');
      setFuente(null);
      setTitle('');
      setTitleTouched(false);
      setLink('');
      setMontaje(montajeInicial);
      setConIa(true);
      setError(null);
    }
  }

  const borrador = useMemo(
    () => (text.trim() ? leerMapeo(text) : null),
    [text],
  );
  const hallazgos = useMemo(
    () => (borrador ? revisar(borrador) : []),
    [borrador],
  );
  const vivos = borrador?.canales.filter((c) => !esLibre(c)).length ?? 0;
  const sugerido =
    borrador?.titulo ??
    (fuente && !/^https?:/.test(fuente) ? tituloDeFichero(fuente) : undefined);
  const titulo = titleTouched ? title : (sugerido ?? title);

  const elegir = async () => {
    setBusy(true);
    setError(null);
    try {
      const file = await pickTextFile();
      if (file) {
        setText(file.text);
        setFuente(file.name);
      }
    } catch (e) {
      logger.warn('[mapeos] no se pudo leer el fichero', e);
      setError('No se ha podido leer ese fichero. Prueba a pegarlo.');
    } finally {
      setBusy(false);
    }
  };

  const traer = async () => {
    const id = idGoogleDoc(link);
    if (!id) {
      setError('Eso no parece un enlace de Google Docs.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(exportGoogleDoc(id, 'md'));
      const body = await res.text();
      if (!res.ok || /^\s*<!doctype html/i.test(body))
        throw new Error(`HTTP ${res.status}`);
      setText(body);
      // El enlace: así ⋯ «Abrir el documento original» lleva a él.
      setFuente(`https://docs.google.com/document/d/${id}/edit`);
      h.success();
    } catch (e) {
      logger.warn('[mapeos] no se pudo traer el documento', e);
      setError(
        'No se ha podido traer. El documento tiene que estar compartido con «cualquiera con el enlace»; si no, en Google Docs: Archivo → Descargar → Markdown (.md) y elígelo aquí.',
      );
    } finally {
      setBusy(false);
    }
  };

  const importar = async () => {
    if (!borrador || !vivos) return;
    if (reemplazando) {
      const ok = await confirmAsync({
        title: '¿Sustituir el contenido del mapeo?',
        message:
          'Cambia para todo el equipo. Las marcas de los canales que siguen igual se quedan; las de los que han cambiado, no.',
        confirmLabel: 'Sustituir',
      });
      if (!ok) return;
    }
    h.success();
    onImport({
      doc: { secciones: borrador.secciones, canales: borrador.canales },
      title: titulo.trim() || 'Mapeo de direcciones',
      montaje,
      fuente: fuente ?? undefined,
      conIa,
    });
  };

  const n = (k: 'error' | 'aviso' | 'duda') =>
    hallazgos.filter((x) => x.nivel === k).length;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={reemplazando ? 'Volver a importar' : 'Importar un mapeo'}
    >
      <SheetScrollView
        style={{ maxHeight: height * 0.82 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <View style={styles.tip}>
          <MaterialIcons
            name="lightbulb-outline"
            size={20}
            color={t.accentText}
          />
          <Text style={styles.tipText}>
            En Google Docs:{' '}
            <Text style={styles.bold}>
              Archivo → Descargar → Markdown (.md)
            </Text>{' '}
            y elígelo aquí. Así llegan las tablas enteras, con sus títulos.
          </Text>
        </View>

        <Pressable
          onPress={() => void elegir()}
          disabled={busy}
          style={({ pressed }) => [styles.pick, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Elegir un fichero"
        >
          <MaterialIcons name="upload-file" size={26} color={t.accentText} />
          <View style={styles.flex}>
            <Text style={styles.pickTitle}>
              {fuente
                ? /^https?:/.test(fuente)
                  ? 'Google Docs'
                  : fuente
                : 'Elegir un fichero'}
            </Text>
            <Text style={styles.pickSub}>
              {fuente
                ? 'Toca para elegir otro'
                : 'Markdown, CSV, TSV o HTML (Archivos, Drive, WhatsApp…)'}
            </Text>
          </View>
        </Pressable>

        <Text style={styles.label}>O el enlace del documento</Text>
        <View style={styles.inputRow}>
          <TextInput
            value={link}
            onChangeText={setLink}
            placeholder="https://docs.google.com/document/d/…"
            placeholderTextColor={t.textMuted}
            style={[styles.input, styles.flex]}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            accessibilityLabel="Enlace de Google Docs"
          />
          <Pressable
            onPress={() => void traer()}
            disabled={busy || !link.trim()}
            style={({ pressed }) => [
              styles.fetch,
              (busy || !link.trim()) && styles.disabled,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Traer el documento"
          >
            {busy ? (
              <ActivityIndicator color={t.background} />
            ) : (
              <Text style={styles.fetchText}>Traer</Text>
            )}
          </Pressable>
        </View>

        <Text style={styles.label}>O pega las tablas</Text>
        <TextInput
          value={text}
          onChangeText={(v) => {
            setText(v);
            setFuente(null);
          }}
          placeholder={EJEMPLO}
          placeholderTextColor={t.textMuted}
          style={styles.area}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Texto del mapeo"
        />

        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}

        {borrador ? (
          <View style={styles.preview} accessibilityLiveRegion="polite">
            <Text style={styles.previewTitle}>
              {vivos
                ? `${vivos} canales en ${borrador.secciones.length} tablas`
                : 'No se ha encontrado ninguna tabla con canales'}
            </Text>
            {borrador.secciones.map((s) => {
              const cs = borrador.canales.filter(
                (c) => c.s === s.id && !esLibre(c),
              ).length;
              return (
                <View key={s.id} style={styles.secRow}>
                  <MaterialIcons
                    name={
                      s.k === 'entradas'
                        ? 'login'
                        : s.k === 'salidas'
                          ? 'logout'
                          : 'table-chart'
                    }
                    size={18}
                    color={t.textSecondary}
                  />
                  <Text style={styles.secName} numberOfLines={1}>
                    {s.t}
                  </Text>
                  <Text style={styles.secN}>{cs}</Text>
                </View>
              );
            })}
            {hallazgos.length ? (
              <View style={styles.hallazgos}>
                {(['error', 'aviso', 'duda'] as const).map((k) =>
                  n(k) ? (
                    <View key={k} style={styles.hz}>
                      <MaterialIcons
                        name={NIVEL_ICON[k]}
                        size={18}
                        color={nivelTono(t, k)}
                      />
                      <Text style={styles.hzText}>
                        {n(k)}{' '}
                        {k === 'error'
                          ? n(k) === 1
                            ? 'error'
                            : 'errores'
                          : k === 'aviso'
                            ? 'para revisar'
                            : 'por confirmar'}
                      </Text>
                    </View>
                  ) : null,
                )}
                <Text style={styles.hzSub}>
                  Se ven con su arreglo en «Revisar» al importarlo.
                </Text>
              </View>
            ) : vivos ? (
              <Text style={styles.hzSub}>
                La revisión de la app no ve nada raro.
              </Text>
            ) : null}
            {borrador.avisos.length ? (
              <Text style={styles.hzSub}>
                No se ha entendido: {borrador.avisos.slice(0, 3).join(' · ')}
              </Text>
            ) : null}
          </View>
        ) : null}

        {borrador && vivos && !reemplazando ? (
          <>
            <Text style={styles.label}>Nombre</Text>
            <TextInput
              value={titulo}
              onChangeText={(v) => {
                setTitle(v);
                setTitleTouched(true);
              }}
              placeholder="Mapeo Edificio Hucha 2026"
              placeholderTextColor={t.textMuted}
              style={styles.input}
              accessibilityLabel="Nombre del mapeo"
            />
            <Text style={styles.label}>Es del montaje</Text>
            <View style={styles.choices}>
              <Choice
                label="Ninguno (suelto)"
                selected={!montaje}
                onPress={() => setMontaje(undefined)}
              />
              {montajes.map((m) => (
                <Choice
                  key={m.id}
                  label={m.title}
                  icon="construction"
                  selected={montaje === m.id}
                  onPress={() => setMontaje(m.id)}
                />
              ))}
            </View>
          </>
        ) : null}

        {borrador && vivos ? (
          <View style={styles.switchRow}>
            <MaterialIcons name="auto-awesome" size={20} color={t.accentText} />
            <Text style={[styles.flex, styles.switchText]}>
              Revisarlo también con IA al importar
            </Text>
            <Switch
              value={conIa}
              onValueChange={(v) => {
                h.toggle();
                setConIa(v);
              }}
              accessibilityLabel="Revisarlo también con IA"
            />
          </View>
        ) : null}

        <AppPrimaryButton
          label={
            reemplazando
              ? 'Sustituir el contenido'
              : vivos
                ? `Importar ${vivos} canales`
                : 'Importar'
          }
          icon="download-done"
          onPress={() => void importar()}
          disabled={!vivos || busy}
          color={t.accent}
          textColor={t.onAccent}
        />
      </SheetScrollView>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    pressed: { opacity: 0.7 },
    disabled: { opacity: 0.4 },
    bold: { fontWeight: '700' },
    content: { gap: spacing.sm, paddingBottom: spacing.xl },
    tip: {
      flexDirection: 'row',
      gap: spacing.sm,
      backgroundColor: t.accentSoft,
      borderRadius: radii.md,
      padding: spacing.md,
    },
    tipText: { ...typography.subhead, color: t.text, flex: 1 },
    pick: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      minHeight: TouchTarget.live,
    },
    pickTitle: { ...typography.title, color: t.text },
    pickSub: { ...typography.caption, color: t.textSecondary },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.sm,
    },
    inputRow: { flexDirection: 'row', gap: spacing.xs },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.card,
      borderRadius: radii.md,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
    },
    fetch: {
      minHeight: TouchTarget.min,
      minWidth: 80,
      borderRadius: radii.md,
      backgroundColor: t.text,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    fetchText: { ...typography.button, color: t.background },
    area: {
      ...typography.footnote,
      fontFamily: mono,
      color: t.text,
      backgroundColor: t.card,
      borderRadius: radii.md,
      minHeight: 120,
      maxHeight: 220,
      padding: spacing.md,
      textAlignVertical: 'top',
    },
    error: { ...typography.subhead, color: t.danger },
    preview: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      gap: spacing.xs,
      marginTop: spacing.sm,
    },
    previewTitle: { ...typography.title, color: t.text, marginBottom: 4 },
    secRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    secName: { ...typography.subhead, color: t.text, flex: 1 },
    secN: {
      ...typography.subhead,
      fontFamily: mono,
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    hallazgos: { gap: 4, marginTop: spacing.sm },
    hz: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    hzText: { ...typography.subhead, color: t.text, fontWeight: '600' },
    hzSub: { ...typography.caption, color: t.textSecondary },
    choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
      marginVertical: spacing.sm,
    },
    switchText: { ...typography.body, color: t.text },
  });

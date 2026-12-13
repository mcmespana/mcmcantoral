/**
 * Dar de alta en ráfaga (`13-inventario-tecnico.md` §5.3): la primera vez
 * es una matada, así que aquí se toca, no se escribe.
 *
 * - Arriba, **dónde** (pegajoso: se recuerda para la siguiente): «Salón ›
 *   Almacén técnico › Ricky».
 * - **Qué es**: categoría → tipo → campos en chips (largo, conectores,
 *   tomas…). El nombre sale solo («XLR 10 m»); se puede cambiar.
 * - **Cuántos** (− n +) y **en lote o uno a uno** (cables en lote, micros
 *   uno a uno: lo dice el tipo).
 * - «Añadir» y el formulario **se queda** con lo mismo para la siguiente
 *   («y ahora ×6 de 5 m»). Lo recién añadido, abajo, con «Deshacer».
 * - Si ya hay una ficha igual, se suma a ella (y a su lote, si está en el
 *   mismo sitio): no se duplica.
 *
 * Parámetros: `lugar` o `dentro` (dónde), `ficha` (añadir más de una que ya
 * existe), `cat` (empezar en una categoría).
 */
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TechGate from '@/components/montaje/KeyPrompt';
import BottomBar, { BOTTOM_BAR_SPACE } from '@/components/ui/BottomBar';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { MaterialIcons } from '@/components/ui/icons';
import SpecsEditor from '@/components/inventario/SpecsEditor';
import DestinoSheet from '@/components/inventario/DestinoSheet';
import {
  BlockTitle,
  CatIcon,
  Choice,
  Stepper,
  SyncLine,
  ZoneDot,
} from '@/components/inventario/parts';
import { useTheme } from '@/hooks/useTheme';
import {
  useInventarioActions,
  useInventarioIndex,
  useInventarioState,
  type AltaHecha,
} from '@/hooks/useInventario';
import {
  CATEGORIES,
  autoName,
  categoryOf,
  colorDe,
  dondeLabel,
  fichaIgual,
  individualPorDefecto,
  isCajaTipo,
  tipoOf,
  isCatId,
  lugarDe,
  lugarLabel,
  piezaName,
  totalFicha,
  type CatId,
  type Destino,
  type Estado,
  type Index,
  type Specs,
} from '@/services/inventario';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

/** El último sitio usado (mientras la app siga abierta). */
let lastDestino: Destino = null;
const recordar = (d: Destino) => {
  lastDestino = d;
};

const ESTADOS_ALTA: { id: Estado; label: string }[] = [
  { id: 'bien', label: 'Bien' },
  { id: 'nuevo', label: 'Nuevo' },
  { id: 'probar', label: 'Por probar' },
  { id: 'averiado', label: 'Averiado' },
];

export default function AltaScreen() {
  return (
    <TechGate>
      <AltaBody />
    </TechGate>
  );
}

function destinoText(ix: Index, d: Destino): string {
  if (!d) return 'Sin sitio (se coloca luego)';
  if ('lugar' in d) return lugarLabel(ix, d.lugar);
  const caja = ix.pieza.get(d.dentro);
  return caja
    ? `${dondeLabel(ix, caja)} › ${piezaName(ix, caja)}`
    : 'Sin sitio';
}

function destinoColor(ix: Index, d: Destino) {
  if (!d) return undefined;
  if ('lugar' in d) return colorDe(ix, d.lugar);
  const caja = ix.pieza.get(d.dentro);
  return caja ? colorDe(ix, lugarDe(ix, caja)?.id) : undefined;
}

/** ¿Sigue existiendo el sitio? (lo pudo borrar otro móvil) */
function vivo(ix: Index, d: Destino): Destino {
  if (!d) return null;
  if ('lugar' in d) return ix.lugar.has(d.lugar) ? d : null;
  return ix.pieza.get(d.dentro)?.caja ? d : null;
}

interface Hecho {
  key: string;
  text: string;
  done: AltaHecha;
  undone?: boolean;
  /** Si era una caja: su pieza, para meterle cosas. */
  caja?: string;
}

function AltaBody() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    lugar?: string;
    dentro?: string;
    ficha?: string;
    cat?: string;
  }>();
  const state = useInventarioState();
  const ix = useInventarioIndex();
  const actions = useInventarioActions();

  const preset = params.ficha ? ix.ficha.get(params.ficha) : undefined;
  const [fichaId, setFichaId] = useState<string | undefined>(params.ficha);
  const [destino, setDestino] = useState<Destino>(() =>
    params.dentro
      ? { dentro: params.dentro }
      : params.lugar
        ? { lugar: params.lugar }
        : lastDestino,
  );
  const [cat, setCat] = useState<CatId>(
    preset?.cat ?? (isCatId(params.cat) ? params.cat : 'cables'),
  );
  const [tipo, setTipo] = useState<string | undefined>(preset?.tipo);
  const [specs, setSpecs] = useState<Specs>(preset?.specs ?? {});
  const [marca, setMarca] = useState(preset?.marca ?? '');
  const [modelo, setModelo] = useState(preset?.modelo ?? '');
  const [name, setName] = useState('');
  const [qty, setQty] = useState(1);
  const [individual, setIndividual] = useState<boolean | null>(null);
  const [more, setMore] = useState(false);
  const [dueno, setDueno] = useState<string | undefined>();
  const [st, setSt] = useState<Estado>('bien');
  const [anio, setAnio] = useState('');
  const [note, setNote] = useState('');
  const [alias, setAlias] = useState('');
  const [picking, setPicking] = useState(false);
  const [hechos, setHechos] = useState<Hecho[]>([]);

  const ficha = fichaId ? ix.ficha.get(fichaId) : undefined;
  const where = vivo(ix, destino);
  const caja = isCajaTipo(ficha?.cat ?? cat, ficha?.tipo ?? tipo);
  const modelos = tipoOf(cat, tipo)?.modelos ?? [];
  const indiv =
    caja ||
    (individual ??
      individualPorDefecto(ficha?.cat ?? cat, ficha?.tipo ?? tipo));
  const auto = ficha?.name ?? autoName({ cat, tipo, specs, marca, modelo });
  const shownName = ficha ? ficha.name : name.trim() || auto;
  const igual = ficha
    ? undefined
    : fichaIgual(ix, { cat, tipo, specs, marca, modelo, name: shownName });
  const catDef = categoryOf(cat);

  // Un modelo elegido con chip es de su tipo: al cambiar de tipo se suelta
  // (lo escrito a mano se queda).
  const soltarModelo = () => {
    if (modelos.some((x) => x.marca === marca && x.modelo === modelo)) {
      setMarca('');
      setModelo('');
    }
  };
  const pickCat = (c: CatId) => {
    soltarModelo();
    setCat(c);
    setTipo(undefined);
    setSpecs({});
    setIndividual(null);
  };
  const pickTipo = (id: string) => {
    soltarModelo();
    if (tipo === id) {
      setTipo(undefined);
      setSpecs({});
    } else {
      setTipo(id);
      setSpecs({ ...(catDef.tipos.find((x) => x.id === id)?.defaults ?? {}) });
    }
    setIndividual(null);
  };

  const add = () => {
    const year = Number(anio);
    const done = actions.alta({
      ...(fichaId ? { fichaId } : {}),
      cat: ficha?.cat ?? cat,
      ...((ficha?.tipo ?? tipo) ? { tipo: ficha?.tipo ?? tipo } : {}),
      ...(ficha ? {} : { specs, marca, modelo }),
      name: shownName,
      qty,
      individual: indiv,
      destino: where,
      ...(dueno ? { dueno } : {}),
      st,
      ...(year >= 1950 && year <= 2200 ? { anio: Math.floor(year) } : {}),
      ...(note.trim() ? { note } : {}),
      ...(alias.trim() && qty === 1 ? { alias } : {}),
    });
    h.success();
    recordar(where);
    const label = alias.trim() && qty === 1 ? alias.trim() : shownName;
    setHechos((list) => [
      {
        key: `${Date.now()}`,
        text: `${qty > 1 ? `${qty} × ` : ''}${label}`,
        done,
        ...(caja && done.piezaIds.length === 1
          ? { caja: done.piezaIds[0] }
          : {}),
      },
      ...list.slice(0, 19),
    ]);
    // Lo propio de esta (nombre, mote, nota) no se arrastra a la siguiente.
    setName('');
    setAlias('');
    setNote('');
  };

  const undo = (hecho: Hecho) => {
    actions.deshacer(hecho.done);
    h.select();
    setHechos((list) =>
      list.map((x) => (x.key === hecho.key ? { ...x, undone: true } : x)),
    );
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: BOTTOM_BAR_SPACE + insets.bottom + spacing.lg },
        ]}
      >
        <SyncLine online={state.online} pending={state.pending} />

        <Pressable
          onPress={() => setPicking(true)}
          style={({ pressed }) => [styles.where, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Dónde: ${destinoText(ix, where)}. Cambiar`}
        >
          <MaterialIcons name="place" size={24} color={t.accentText} />
          <View style={styles.flex}>
            <Text style={styles.whereKicker}>Añadiendo en</Text>
            <View style={styles.whereLine}>
              <ZoneDot color={destinoColor(ix, where)} />
              <Text style={styles.whereText} numberOfLines={2}>
                {destinoText(ix, where)}
              </Text>
            </View>
          </View>
          <Text style={styles.change}>Cambiar</Text>
        </Pressable>

        {ficha ? (
          <View style={styles.preset}>
            <CatIcon cat={ficha.cat} />
            <View style={styles.flex}>
              <Text style={styles.presetKicker}>Más unidades de</Text>
              <Text style={styles.presetName}>{ficha.name}</Text>
              <Text style={styles.meta}>Ya hay {totalFicha(ix, ficha.id)}</Text>
            </View>
            <Pressable
              onPress={() => setFichaId(undefined)}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="Dar de alta otra cosa"
            >
              <MaterialIcons name="close" size={22} color={t.textSecondary} />
            </Pressable>
          </View>
        ) : (
          <>
            <BlockTitle title="Qué es" />
            <View style={styles.wrap}>
              {CATEGORIES.map((c) => (
                <Choice
                  key={c.id}
                  label={c.label}
                  icon={c.icon}
                  selected={cat === c.id}
                  onPress={() => pickCat(c.id)}
                />
              ))}
            </View>
            <BlockTitle title="Tipo" />
            <View style={styles.wrap}>
              {catDef.tipos.map((x) => (
                <Choice
                  key={x.id}
                  label={x.label}
                  selected={tipo === x.id}
                  onPress={() => pickTipo(x.id)}
                />
              ))}
            </View>
            {tipo ? (
              <View style={styles.specs}>
                <SpecsEditor
                  cat={cat}
                  tipo={tipo}
                  specs={specs}
                  onChange={setSpecs}
                />
              </View>
            ) : null}
            {modelos.length ? (
              <>
                <BlockTitle title="Modelo" />
                <View style={styles.wrap}>
                  {modelos.map((x) => {
                    const on = marca === x.marca && modelo === x.modelo;
                    return (
                      <Choice
                        key={`${x.marca} ${x.modelo}`}
                        label={`${x.marca} ${x.modelo}`}
                        selected={on}
                        onPress={() => {
                          setMarca(on ? '' : x.marca);
                          setModelo(on ? '' : x.modelo);
                        }}
                      />
                    );
                  })}
                </View>
              </>
            ) : null}
            <BlockTitle title="Nombre" />
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={auto}
              placeholderTextColor={t.textSecondary}
              style={styles.input}
              autoCapitalize="sentences"
              maxLength={120}
              accessibilityLabel={`Nombre. Si no escribes nada: ${auto}`}
            />
            {igual ? (
              <Text style={styles.hint}>
                Se suma a «{igual.name}», que ya está (hay{' '}
                {totalFicha(ix, igual.id)}).
              </Text>
            ) : (
              <Text style={styles.hint}>
                Si lo dejas así, se llama «{auto}».
              </Text>
            )}
          </>
        )}

        <BlockTitle title="Cuántos" />
        <View style={styles.qtyRow}>
          <Stepper value={qty} onChange={setQty} label="Unidades" />
          {qty > 1 && !caja ? (
            <SegmentedControl
              options={[
                { value: 'lote', label: 'En lote' },
                { value: 'uno', label: 'Uno a uno' },
              ]}
              value={indiv ? 'uno' : 'lote'}
              onChange={(v) => setIndividual(v === 'uno')}
              accentColor={t.text}
              style={styles.flex}
              accessibilityLabel="Cómo se cuentan"
            />
          ) : null}
        </View>
        {qty > 1 && !caja ? (
          <Text style={styles.hint}>
            {indiv
              ? `${qty} piezas sueltas, numeradas (para etiquetarlas una a una).`
              : `Un lote de ${qty}: se cuentan, no se etiquetan una a una (se puede separar luego).`}
          </Text>
        ) : null}

        <Pressable
          onPress={() => setMore((v) => !v)}
          style={styles.moreHead}
          accessibilityRole="button"
          accessibilityState={{ expanded: more }}
        >
          <Text style={styles.moreText}>
            Más datos: {ficha ? '' : 'marca, modelo, '}dueño, estado, año, nota
          </Text>
          <MaterialIcons
            name={more ? 'expand-less' : 'expand-more'}
            size={22}
            color={t.textSecondary}
          />
        </Pressable>
        {more ? (
          <View style={styles.moreBody}>
            {!ficha ? (
              <View style={styles.twoCols}>
                <TextInput
                  value={marca}
                  onChangeText={setMarca}
                  placeholder="Marca"
                  placeholderTextColor={t.textSecondary}
                  style={[styles.input, styles.flex]}
                  accessibilityLabel="Marca"
                />
                <TextInput
                  value={modelo}
                  onChangeText={setModelo}
                  placeholder="Modelo"
                  placeholderTextColor={t.textSecondary}
                  style={[styles.input, styles.flex]}
                  accessibilityLabel="Modelo"
                />
              </View>
            ) : null}
            {qty === 1 ? (
              <TextInput
                value={alias}
                onChangeText={setAlias}
                placeholder="Mote (Ricky, Chiquitini…)"
                placeholderTextColor={t.textSecondary}
                style={styles.input}
                accessibilityLabel="Mote"
              />
            ) : null}
            <Text style={styles.label}>De quién es</Text>
            <View style={styles.wrap}>
              <Choice
                label="Del colegio"
                selected={!dueno}
                onPress={() => setDueno(undefined)}
              />
              {ix.inv.duenos.map((d) => (
                <Choice
                  key={d.id}
                  label={d.name}
                  icon={d.kind === 'empresa' ? 'business' : 'person'}
                  selected={dueno === d.id}
                  onPress={() => setDueno(d.id)}
                />
              ))}
            </View>
            <Text style={styles.label}>Cómo está</Text>
            <View style={styles.wrap}>
              {ESTADOS_ALTA.map((e) => (
                <Choice
                  key={e.id}
                  label={e.label}
                  selected={st === e.id}
                  onPress={() => setSt(e.id)}
                />
              ))}
            </View>
            <View style={styles.twoCols}>
              <TextInput
                value={anio}
                onChangeText={(v) => setAnio(v.replace(/\D/g, '').slice(0, 4))}
                placeholder="Año de compra"
                placeholderTextColor={t.textSecondary}
                keyboardType="number-pad"
                style={[styles.input, styles.flex]}
                accessibilityLabel="Año de compra"
              />
            </View>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Nota (cinta roja, le falla el pin 2…)"
              placeholderTextColor={t.textSecondary}
              style={[styles.input, styles.multi]}
              multiline
              accessibilityLabel="Nota"
            />
          </View>
        ) : null}

        {hechos.length ? (
          <>
            <BlockTitle title="Recién añadido" />
            <View style={styles.card}>
              {hechos.map((x, i) => (
                <View key={x.key} style={[styles.doneRow, i > 0 && styles.sep]}>
                  <MaterialIcons
                    name={x.undone ? 'undo' : 'check'}
                    size={20}
                    color={x.undone ? t.textMuted : t.success}
                  />
                  <Text
                    style={[styles.doneText, x.undone && styles.undone]}
                    numberOfLines={2}
                  >
                    {x.text}
                  </Text>
                  {x.caja && !x.undone ? (
                    <Pressable
                      onPress={() => {
                        h.select();
                        setDestino({ dentro: x.caja as string });
                      }}
                      style={styles.doneAction}
                      accessibilityRole="button"
                      accessibilityLabel={`Meter cosas en ${x.text}`}
                    >
                      <Text style={styles.link}>Meter cosas</Text>
                    </Pressable>
                  ) : null}
                  {!x.undone ? (
                    <Pressable
                      onPress={() => undo(x)}
                      style={styles.doneAction}
                      accessibilityRole="button"
                      accessibilityLabel={`Deshacer ${x.text}`}
                    >
                      <Text style={styles.link}>Deshacer</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>

      <BottomBar
        items={[
          {
            key: 'add',
            icon: 'add',
            label: `Añadir${qty > 1 ? ` ${qty}` : ''}: ${shownName}`,
            primary: true,
            grow: true,
            strong: true,
            live: true,
            onPress: add,
          },
        ]}
      />

      <DestinoSheet
        visible={picking}
        onClose={() => setPicking(false)}
        title="¿Dónde está?"
        value={where}
        allowNone
        onPick={(d) => {
          setDestino(d);
          recordar(d);
          setPicking(false);
        }}
      />
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    content: {
      padding: spacing.md,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    flex: { flex: 1 },
    pressed: { opacity: 0.7 },
    where: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      minHeight: TouchTarget.live + spacing.md,
    },
    whereKicker: { ...typography.sectionLabel, color: t.textSecondary },
    whereLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    whereText: { ...typography.title, color: t.text, flexShrink: 1 },
    change: { ...typography.button, color: t.accentText },
    preset: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      marginTop: spacing.md,
    },
    presetKicker: { ...typography.sectionLabel, color: t.textSecondary },
    presetName: { ...typography.h3, color: t.text },
    meta: { ...typography.caption, color: t.textSecondary },
    iconBtn: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      alignItems: 'center',
      justifyContent: 'center',
    },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    specs: { marginTop: spacing.md },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.sm,
    },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.card,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
    },
    multi: {
      minHeight: TouchTarget.live * 1.5,
      paddingTop: spacing.sm,
      textAlignVertical: 'top',
    },
    hint: {
      ...typography.caption,
      color: t.textSecondary,
      marginTop: spacing.xs,
    },
    qtyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    moreHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: TouchTarget.min,
      marginTop: spacing.lg,
    },
    moreText: { ...typography.button, color: t.textSecondary, flex: 1 },
    moreBody: { gap: spacing.sm },
    twoCols: { flexDirection: 'row', gap: spacing.sm },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      overflow: 'hidden',
    },
    doneRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.min + spacing.xs,
    },
    sep: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    doneText: { ...typography.body, color: t.text, flex: 1 },
    undone: { color: t.textMuted, textDecorationLine: 'line-through' },
    doneAction: { minHeight: TouchTarget.min, justifyContent: 'center' },
    link: { ...typography.button, color: t.accentText },
  });

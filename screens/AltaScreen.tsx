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
 * - Elegido el tipo, categorías y tipos **se pliegan** en una fila («XLR ·
 *   Cambiar»): lo que cambia de una a otra (largo, cuántos) queda a la vista.
 * - «Añadir» y el formulario **se queda** con lo mismo para la siguiente
 *   («y ahora ×6 de 5 m»). Lo recién añadido, abajo y en un
 *   aviso, con «Deshacer».
 * - Si ya hay una ficha igual, se suma a ella (y a su lote, si está en el
 *   mismo sitio): no se duplica.
 *
 * Parámetros: `lugar` o `dentro` (dónde), `ficha` (añadir más de una que ya
 * existe), `cat` (empezar en una categoría), `code` (un código leído que no
 * era de nada: la siguiente alta es una pieza suelta con ese código).
 *
 * «Escanear etiquetas» (F3): la cámara en ráfaga; cada etiqueta nueva es una
 * pieza suelta más con lo que dice el formulario y ese código.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TechGate from '@/components/montaje/KeyPrompt';
import BottomBar, { BOTTOM_BAR_SPACE } from '@/components/ui/BottomBar';
import KeyboardScroll from '@/components/ui/KeyboardScroll';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { MaterialIcons } from '@/components/ui/icons';
import SpecsEditor from '@/components/inventario/SpecsEditor';
import DestinoSheet from '@/components/inventario/DestinoSheet';
import CodeScanner, {
  type ScanFeedback,
} from '@/components/inventario/CodeScanner';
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
  inventarioStore,
  isCajaTipo,
  tipoOf,
  isCatId,
  lugarDe,
  lugarLabel,
  piezaName,
  porCodigo,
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
import { useToast } from '@/contexts/AppToastContext';
import { h } from '@/utils/haptics';

/** El último sitio usado (mientras la app siga abierta). */
let lastDestino: Destino = null;
const recordar = (d: Destino) => {
  lastDestino = d;
};

/** Clave de cada fila de «Recién añadido». */
let serie = 0;
const claveHecho = () => `h${++serie}`;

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
    code?: string;
  }>();
  const state = useInventarioState();
  const ix = useInventarioIndex();
  const actions = useInventarioActions();
  const { toast } = useToast();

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
  // Eligiendo qué es: las categorías y los tipos, desplegados.
  const [eligiendo, setEligiendo] = useState(!preset?.tipo);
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
  const [scanning, setScanning] = useState(false);
  // Un código que llegó sin dueño: la siguiente alta es una pieza con él.
  const [codigo, setCodigo] = useState<string | undefined>(
    params.code?.trim() || undefined,
  );
  const [lastCodeParam, setLastCodeParam] = useState(params.code);
  if (params.code !== lastCodeParam) {
    setLastCodeParam(params.code);
    if (params.code?.trim()) setCodigo(params.code.trim());
  }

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
  const codigoDe = codigo ? porCodigo(ix, codigo) : undefined;
  // Con código, una pieza suelta.
  const n = codigo ? 1 : qty;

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
    setEligiendo(false);
    // El que ya estaba: solo se pliega, sin perder lo elegido.
    if (tipo === id) return;
    soltarModelo();
    setTipo(id);
    setSpecs({ ...(catDef.tipos.find((x) => x.id === id)?.defaults ?? {}) });
    setIndividual(null);
  };

  /**
   * Dar de alta lo del formulario. Con `code` (el escáner o `?code=`), una
   * pieza suelta con ese código. Devuelve cómo se llama lo añadido.
   */
  const add = (code?: string, quiet = false): string => {
    const year = Number(anio);
    const qn = code ? 1 : qty;
    const done = actions.alta({
      ...(fichaId ? { fichaId } : {}),
      cat: ficha?.cat ?? cat,
      ...((ficha?.tipo ?? tipo) ? { tipo: ficha?.tipo ?? tipo } : {}),
      ...(ficha ? {} : { specs, marca, modelo }),
      name: shownName,
      qty: qn,
      individual: code ? true : indiv,
      ...(code ? { codes: [code] } : {}),
      destino: where,
      ...(dueno ? { dueno } : {}),
      st,
      ...(year >= 1950 && year <= 2200 ? { anio: Math.floor(year) } : {}),
      ...(note.trim() ? { note } : {}),
      ...(alias.trim() && qn === 1 ? { alias } : {}),
    });
    // Desde el escáner, las hápticas las pone él.
    if (!quiet) h.success();
    recordar(where);
    // El nombre de verdad («Shure SM58 #3»), del índice de después.
    const now = inventarioStore.index();
    const first =
      done.piezaIds.length === 1 ? now.pieza.get(done.piezaIds[0]) : undefined;
    const label = first
      ? piezaName(now, first)
      : alias.trim() && qn === 1
        ? alias.trim()
        : shownName;
    const hecho: Hecho = {
      key: claveHecho(),
      text: `${qn > 1 ? `${qn} × ` : ''}${label}${code ? ` · ${code}` : ''}`,
      done,
      ...(caja && done.piezaIds.length === 1 ? { caja: done.piezaIds[0] } : {}),
    };
    setHechos((list) => [hecho, ...list.slice(0, 19)]);
    // «Recién añadido» queda abajo, fuera de la vista: sin esto, el botón
    // parecía no hacer nada y se daba dos veces.
    if (!quiet) {
      toast.show({
        label: `Añadido: ${hecho.text}`,
        variant: 'success',
        actionLabel: 'Deshacer',
        onActionPress: ({ hide }) => {
          hide();
          undo(hecho);
        },
      });
    }
    // Lo propio de esta (nombre, mote, nota) no se arrastra a la siguiente.
    setName('');
    setAlias('');
    setNote('');
    return label;
  };

  // Sin decir qué es, saldría una ficha «Cables de señal» que no sirve.
  const vacio =
    !ficha && !tipo && !name.trim() && !marca.trim() && !modelo.trim();

  const addMain = () => {
    if (vacio || (codigo && codigoDe)) {
      h.error();
      return;
    }
    add(codigo);
    setCodigo(undefined);
  };

  /** Cada etiqueta nueva, una pieza más; las conocidas se avisan. */
  const onScan = (raw: string): ScanFeedback => {
    // Las hápticas las pone el escáner.
    if (!ficha && !tipo) {
      return { tone: 'error', text: 'Elige primero qué es' };
    }
    const code = raw.trim();
    // El índice al día: en una ráfaga se leen varias antes de repintar.
    const now = inventarioStore.index();
    const other = porCodigo(now, code);
    if (other) {
      return { tone: 'warn', text: `Ya es de ${piezaName(now, other)}` };
    }
    return { tone: 'ok', text: `${code} → ${add(code, true)}` };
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
      <KeyboardScroll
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
            {tipo && !eligiendo ? (
              <Pressable
                onPress={() => {
                  h.select();
                  setEligiendo(true);
                }}
                style={({ pressed }) => [
                  styles.preset,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Qué es: ${tipoOf(cat, tipo)?.label ?? ''}, ${catDef.label}. Cambiar`}
              >
                <CatIcon cat={cat} />
                <View style={styles.flex}>
                  <Text style={styles.presetKicker}>{catDef.label}</Text>
                  <Text style={styles.presetName} numberOfLines={2}>
                    {tipoOf(cat, tipo)?.label}
                  </Text>
                </View>
                <Text style={styles.change}>Cambiar</Text>
              </Pressable>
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
              </>
            )}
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
          </>
        )}

        <BlockTitle title="Cuántos" />
        {codigo ? (
          <View style={styles.codeChip}>
            <MaterialIcons name="qr-code" size={20} color={t.accentText} />
            <View style={styles.flex}>
              <Text style={styles.codeText} numberOfLines={1}>
                Una pieza con el código {codigo}
              </Text>
              {codigoDe ? (
                <Text style={styles.codeWarn}>
                  Ya es de {piezaName(ix, codigoDe)}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={() => {
                h.select();
                setCodigo(undefined);
              }}
              style={styles.codeClose}
              accessibilityRole="button"
              accessibilityLabel={`Quitar el código ${codigo}`}
            >
              <MaterialIcons name="close" size={22} color={t.textSecondary} />
            </Pressable>
          </View>
        ) : null}
        <View style={[styles.qtyRow, codigo ? styles.hidden : null]}>
          <Stepper value={qty} onChange={setQty} label="Unidades" />
          {qty > 1 && !caja ? (
            <SegmentedControl
              options={[
                { value: 'lote', label: 'En lote' },
                { value: 'uno', label: 'Uno a uno' },
              ]}
              value={indiv ? 'uno' : 'lote'}
              onChange={(v) => setIndividual(v === 'uno')}
              style={styles.flex}
              accessibilityLabel="Cómo se cuentan"
            />
          ) : null}
        </View>
        {qty > 1 && !caja && !codigo ? (
          <Text style={styles.hint}>
            {indiv
              ? `${qty} piezas sueltas, numeradas (para etiquetarlas una a una).`
              : `Un lote de ${qty}: se cuentan, no se etiquetan una a una (se puede separar luego).`}
          </Text>
        ) : null}

        {/* Después de cuántos: el número cambia en cada una, el nombre casi nunca. */}
        {ficha ? null : (
          <>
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
            {n === 1 ? (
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
      </KeyboardScroll>

      <BottomBar
        items={[
          {
            key: 'add',
            icon: 'add',
            label: vacio
              ? 'Elige qué es'
              : `Añadir${n > 1 ? ` ${n}` : ''}: ${shownName}`,
            primary: true,
            grow: true,
            strong: true,
            live: true,
            disabled: vacio || !!codigoDe,
            onPress: addMain,
          },
          {
            key: 'scan',
            icon: 'qr-code-scanner',
            label: 'Dar de alta escaneando etiquetas',
            live: true,
            onPress: () => {
              h.tap();
              setScanning(true);
            },
          },
        ]}
      />

      <CodeScanner
        visible={scanning}
        title="Dar de alta escaneando"
        subtitle={ficha || tipo ? shownName : 'Elige antes qué es'}
        continuous
        onCode={onScan}
        onClose={() => setScanning(false)}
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
    hidden: { display: 'none' },
    codeChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: t.accentSoft,
      borderRadius: radii.md,
      paddingLeft: spacing.md,
      minHeight: TouchTarget.live,
      marginBottom: spacing.sm,
    },
    codeText: { ...typography.body, color: t.text, fontWeight: '600' },
    codeWarn: { ...typography.caption, color: t.danger },
    codeClose: {
      width: TouchTarget.live,
      height: TouchTarget.live,
      alignItems: 'center',
      justifyContent: 'center',
    },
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

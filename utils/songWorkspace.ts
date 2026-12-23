/**
 * El Atril según el sitio que hay (iPad, iPad Pro, ventana partida, móvil).
 *
 * Alrededor de la letra pueden ir dos paneles que se abren y se cierran de un
 * toque:
 *
 *  - **Lista** (izquierda): la playlist, el repertorio o el bloque, con la
 *    canción de ahora resaltada y la siguiente marcada. Tocar una = ir a ella
 *    (y, si diriges, mandarla a todos).
 *  - **Consola** (derecha, solo quien dirige): avisos, «Ahora hacemos…»,
 *    cuenta atrás, conectados y reacciones, sin hojas encima de la letra.
 *
 * Con ancho de sobra (iPad en horizontal, ≥ `DOCK_MIN_WIDTH`) los paneles se
 * **acoplan**: ocupan su columna y la letra se reparte en el resto (a dos o
 * tres columnas si caben). Con menos (iPad en vertical, Split View, móvil)
 * **flotan** encima y se cierran solos al elegir: la letra no pierde ancho.
 *
 * Lo que la persona abre o cierra a mano en modo acoplado se recuerda
 * (`listPanel` / `consolePanel` en los ajustes); `null` = lo de serie.
 * La letra nunca baja de `MIN_SHEET_WIDTH`: si con los dos paneles no
 * llegara, se queda la consola (quien dirige la necesita más).
 */
import type { LiveRepertorioItem } from '@/services/live/protocol';
import type { SongNavItem } from '@/utils/songNavList';
import { transposeLabel } from '@/utils/transposeKey';
import type { RowVoicing, VoicingToken } from '@/utils/songVoicing';
import {
  introMarks,
  leadsA11y,
  soloMarks,
  type SongLeads,
} from '@/utils/songLeads';
import { songTitle } from '@/utils/songTitle';

/** Desde aquí los paneles se acoplan (iPad 11″ horizontal = 1180-1194). */
export const DOCK_MIN_WIDTH = 1000;
/** Lo mínimo que se le deja a la letra con paneles acoplados. */
export const MIN_SHEET_WIDTH = 480;
/** Con este ancho la lista sale abierta de serie aunque se dirija. */
const ROOMY_WIDTH = 1250;

export interface WorkspaceInput {
  width: number;
  /** Hay lista por la que pasar (más de una canción o un directo). */
  hasList: boolean;
  /** Quien mira dirige el directo. */
  isMaster: boolean;
  /** Preferencias guardadas (solo cuentan acopladas); `null` = de serie. */
  listPref: boolean | null;
  consolePref: boolean | null;
  /** «Solo la letra»: no se ve nada más. */
  readerMode: boolean;
}

export interface Workspace {
  /** Los paneles van al lado de la letra (si no, flotan encima). */
  docked: boolean;
  listWidth: number;
  consoleWidth: number;
  /** Abiertos de partida (acoplados). Flotando empiezan siempre cerrados. */
  listOpen: boolean;
  consoleOpen: boolean;
}

export function panelWidths(width: number, docked: boolean) {
  if (!docked) {
    return {
      listWidth: Math.round(Math.min(340, width * 0.86)),
      consoleWidth: Math.round(Math.min(380, width * 0.9)),
    };
  }
  const roomy = width >= 1300;
  return { listWidth: roomy ? 296 : 264, consoleWidth: roomy ? 320 : 292 };
}

export function songWorkspace(input: WorkspaceInput): Workspace {
  const docked = input.width >= DOCK_MIN_WIDTH;
  const { listWidth, consoleWidth } = panelWidths(input.width, docked);
  if (!docked || input.readerMode) {
    return {
      docked,
      listWidth,
      consoleWidth,
      listOpen: false,
      consoleOpen: false,
    };
  }
  const consoleOpen = input.isMaster && (input.consolePref ?? true);
  let listOpen =
    input.hasList &&
    (input.listPref ?? (!consoleOpen || input.width >= ROOMY_WIDTH));
  if (listOpen && consoleOpen && !fits(input.width, listWidth, consoleWidth)) {
    listOpen = false;
  }
  return { docked, listWidth, consoleWidth, listOpen, consoleOpen };
}

/** ¿Cabe la letra con los dos paneles acoplados? */
export function fits(width: number, listWidth: number, consoleWidth: number) {
  return width - listWidth - consoleWidth >= MIN_SHEET_WIDTH;
}

/**
 * Lo que se guarda al abrir o cerrar un panel acoplado a mano. Si al abrir
 * uno la letra se quedaría sin sitio, el otro se cierra (y se recuerda).
 */
export function togglePanel(
  which: 'list' | 'console',
  ws: Workspace,
  width: number,
): { listPanel?: boolean; consolePanel?: boolean } {
  const opening = which === 'list' ? !ws.listOpen : !ws.consoleOpen;
  const patch: { listPanel?: boolean; consolePanel?: boolean } =
    which === 'list' ? { listPanel: opening } : { consolePanel: opening };
  if (opening && ws.docked && !fits(width, ws.listWidth, ws.consoleWidth)) {
    if (which === 'list' && ws.consoleOpen) patch.consolePanel = false;
    if (which === 'console' && ws.listOpen) patch.listPanel = false;
  }
  return patch;
}

// ── Qué enseña la Lista ──

export interface SetlistRowData {
  key: string;
  title: string;
  /** «Re · cejilla 3», «+2 · cejilla 1»… (sin `tokens`). */
  sub?: string;
  /** «SOL · C/3 · +5», como lo ve este aparato (`utils/songVoicing.ts`). */
  tokens?: VoicingToken[];
  tokensLabel?: string;
  /** Quien empieza: al principio de la segunda línea («🎺»). */
  intro?: string;
  /** Los solos y quien cierra: al final («🎸 bajo»). */
  solo?: string;
  /** Lo mismo, para el lector de pantalla. */
  leadsLabel?: string;
}

export interface Setlist {
  title: string;
  caption?: string;
  rows: SetlistRowData[];
  /** La de ahora (−1 = ninguna). */
  current: number;
  /** Suena una suelta: dónde se dejó la lista (−1 = no se sabe). */
  anchor: number;
  /** Título de la suelta que suena (fuera de la lista). */
  loose?: string;
  /** Tocar una lleva a ella (no, si sigues un directo). */
  selectable: boolean;
}

/** «12. Noche de paz» → «Noche de paz». */
export const bareTitle = (t: string) => t.replace(/^\d+\.\s*/, '');

/** Las marcas de una fila (si las tiene). */
const rowLeads = (l: SongLeads | undefined) => {
  const intro = introMarks(l);
  const solo = soloMarks(l);
  return intro || solo
    ? {
        ...(intro ? { intro } : {}),
        ...(solo ? { solo } : {}),
        leadsLabel: leadsA11y(l),
      }
    : {};
};

const joinSub = (parts: (string | null | undefined | false)[]) =>
  parts.filter(Boolean).join(' · ') || undefined;

/**
 * La Lista del Atril. Quien **sigue** un directo ve el repertorio de quien
 * dirige (su propia lista es solo la canción de ahora) y no lo puede llevar;
 * el resto, la lista con la que abrió la canción. `null` = no hay por dónde
 * pasar (una sola canción).
 */
export function setlistFor(input: {
  /** El repertorio del directo, si sigues (y no vas por libre). */
  followed?: { name?: string; items: LiveRepertorioItem[] } | null;
  followedIndex?: number;
  /** Lo que suena en el directo (si no está en el repertorio, es suelta). */
  followedSongTitle?: string;
  /**
   * Quien sigue puede tocar una fila (y se va por libre): la lista del
   * directo deja de ser solo para mirar (usuario, 10/12/2026).
   */
  followedSelectable?: boolean;
  /** El pie de la lista del directo («La lleva quien dirige»). */
  followedCaption?: string;
  navigationList?: SongNavItem[] | null;
  currentIndex?: number;
  /** Suelta tocada desde la lista: dónde se dejó (`utils/atrilList.ts`). */
  anchor?: number;
  looseTitle?: string;
  /** Quien dirige: la lista lleva el nombre del repertorio que manda. */
  masterRepertorioName?: string | null;
  /** «Repertorio» / «Playlist» según la temporada (`useListVocab`). */
  selectionName: string;
  fromSelection: boolean;
  /** Las marcas de «empieza» / «solo» de cada canción (`useSongLeads`). */
  leadsFor?: (filename: string) => SongLeads | undefined;
  /** Tono y cejilla de cada una como los ve este aparato. */
  voicingFor?: (filename: string) => RowVoicing | undefined;
}): Setlist | null {
  const voiced = (filename: string, sub: string | undefined) => {
    const v = input.voicingFor?.(filename);
    return v ? { tokens: v.tokens, tokensLabel: v.label } : { sub };
  };
  const { followed } = input;
  if (followed && followed.items.length > 1) {
    const at = input.followedIndex ?? -1;
    return {
      title: followed.name || 'Directo',
      caption: input.followedCaption ?? 'La lleva quien dirige',
      current: at,
      anchor: -1,
      loose:
        at < 0 && input.followedSongTitle
          ? bareTitle(input.followedSongTitle)
          : undefined,
      selectable: !!input.followedSelectable,
      rows: followed.items.map((it) => ({
        key: it.filename,
        title: bareTitle(songTitle(it.filename, it.title)),
        ...voiced(
          it.filename,
          joinSub([
            it.transpose ? transposeLabel(it.transpose) : null,
            it.capo ? `cejilla ${it.capo}` : null,
          ]),
        ),
        ...rowLeads(input.leadsFor?.(it.filename)),
      })),
    };
  }
  const list = input.navigationList;
  if (!list || list.length < 2) return null;
  const master = input.masterRepertorioName != null;
  return {
    title:
      input.masterRepertorioName ||
      (input.fromSelection ? input.selectionName : 'Lista'),
    caption: master ? 'Tocar una la manda a todos' : undefined,
    current: typeof input.currentIndex === 'number' ? input.currentIndex : -1,
    anchor: input.anchor ?? -1,
    loose:
      input.anchor !== undefined && input.looseTitle
        ? bareTitle(input.looseTitle)
        : undefined,
    selectable: true,
    rows: list.map((it) => ({
      key: it.filename,
      title: bareTitle(songTitle(it.filename, it.title)),
      ...voiced(
        it.filename,
        joinSub([it.key, it.capo ? `cejilla ${it.capo}` : null]),
      ),
      ...rowLeads(input.leadsFor?.(it.filename)),
    })),
  };
}

/**
 * Informes en PDF del área técnica, para mandarlos por WhatsApp (usuario,
 * 05/12/2026: «que todo se pueda sacar con informes en PDF cómodos para
 * compartir»). HTML de una página A4 que se lee bien en el móvil: título
 * grande, cuatro cifras arriba, lo que no aparece en un recuadro y luego el
 * detalle por sitio o por equipo.
 *
 * Lo convierte en PDF `utils/montajeShare.ts` (expo-print en el móvil, la
 * ventana de imprimir en web). Lógica PURA: `__tests__/montajeReport.test.ts`.
 */
import {
  allTaskStats,
  categoryLabel,
  dateLabel,
  pctLabel,
  siteGroups,
  doneOf,
  statsOf,
  summaryLine,
  teamStats,
  teamTasks,
  tripOf,
  unitsLabel,
  type MaterialRow,
  type Montaje,
  type MontajeMeta,
  type Trip,
  type WorkPhase,
} from './model';

export type ReportKind = 'resumen' | 'falta' | 'material' | 'equipos';

export interface ReportOption {
  kind: ReportKind;
  title: string;
  hint: string;
}

/** Los informes que se ofrecen, con su nombre según la fase. */
export function reportOptions(phase: WorkPhase): ReportOption[] {
  const ida = phase === 'montaje';
  return [
    {
      kind: 'resumen',
      title: 'Todo el montaje',
      hint: 'Cómo va, el material, los equipos y los enlaces',
    },
    {
      kind: 'falta',
      title: ida ? 'Lo que falta' : 'Lo que no ha vuelto',
      hint: ida
        ? 'Lo pendiente y lo que no aparece, para el grupo'
        : 'Lo que no se ha recogido, para el grupo',
    },
    {
      kind: 'material',
      title: 'Lista de material',
      hint: 'Por sitio y con casillas, para ir marcando',
    },
    {
      kind: 'equipos',
      title: 'Equipos y tareas',
      hint: 'Quién va en cada equipo y qué tiene que hacer',
    },
  ];
}

export function reportTitle(kind: ReportKind, phase: WorkPhase): string {
  return reportOptions(phase).find((o) => o.kind === kind)?.title ?? '';
}

/** «Lo que falta · Villancicos 2026» (sin lo que no vale en un fichero). */
export function reportFileName(
  kind: ReportKind,
  phase: WorkPhase,
  title: string,
): string {
  const name = `${reportTitle(kind, phase)} · ${title}`
    .replace(/[^\p{L}\p{N}\-_ ·]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return name || 'Informe';
}

export function esc(text: string | number | undefined | null): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

/** «5 dic 2026, 18:40». */
export function generatedLabel(d: Date): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${hh}:${mm}`;
}

// Colores del papel: los de «Papel» de `constants/theme.ts` (aquí no hay
// tema; un PDF es siempre claro).
const CSS = `
@page { size: A4; margin: 16mm 14mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; color: #17140F; font: 11pt/1.4 -apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif; }
header { border-bottom: 3pt solid #FFBE2E; padding-bottom: 9pt; margin-bottom: 4pt; }
.kicker { font-size: 8.5pt; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #8A5800; }
h1 { font-size: 22pt; line-height: 1.15; margin: 3pt 0; letter-spacing: -.02em; }
.sub { color: #5A5244; font-size: 10pt; }
.stats { display: flex; gap: 8pt; margin: 12pt 0 4pt; }
.stat { flex: 1; border: 1pt solid #E3DBCB; border-radius: 8pt; padding: 7pt 9pt; }
.stat b { display: block; font-size: 17pt; line-height: 1.1; }
.stat span { color: #5A5244; font-size: 8.5pt; }
.stat.warn { border-color: #C62E23; }
.stat.warn b { color: #C62E23; }
.line { margin: 6pt 0 0; color: #5A5244; font-size: 10pt; }
h2 { font-size: 14pt; margin: 18pt 0 4pt; }
h3 { display: flex; justify-content: space-between; align-items: baseline; font-size: 11pt; margin: 12pt 0 3pt; padding-bottom: 3pt; border-bottom: 1.5pt solid #17140F; }
h3 small { font-weight: 400; color: #5A5244; font-size: 9pt; }
table { width: 100%; border-collapse: collapse; }
td { padding: 5pt 4pt; border-bottom: 1pt solid #EFE9DC; vertical-align: top; }
tr { break-inside: avoid; }
.st { width: 20pt; text-align: center; font-weight: 700; font-size: 12pt; }
.units { width: 56pt; text-align: right; font-weight: 700; white-space: nowrap; }
.cat { width: 72pt; color: #6B6354; font-size: 9pt; }
.note { display: block; color: #5A5244; font-size: 9pt; }
.by { color: #6B6354; font-size: 8.5pt; white-space: nowrap; width: 26pt; text-align: right; }
.ok { color: #1E8A4C; }
.lost { color: #C62E23; }
.skip, .done td { color: #6B6354; }
.box { display: inline-block; width: 10pt; height: 10pt; border: 1.4pt solid #8A5800; border-radius: 2pt; vertical-align: -1pt; }
.alert { border: 1.5pt solid #C62E23; border-radius: 8pt; padding: 7pt 10pt; margin: 12pt 0 0; break-inside: avoid; }
.alert b { color: #C62E23; }
.alert ul { margin: 4pt 0 0; padding-left: 14pt; }
.team { break-inside: avoid; border: 1pt solid #E3DBCB; border-radius: 8pt; padding: 8pt 10pt; margin: 8pt 0; }
.team h4 { display: flex; justify-content: space-between; margin: 0; font-size: 12pt; }
.team h4 small { font-weight: 600; color: #8A5800; }
.people { margin: 2pt 0; font-size: 10pt; }
.fn { color: #5A5244; font-size: 9.5pt; white-space: pre-wrap; margin: 2pt 0 4pt; }
.phase { font-size: 8.5pt; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #5A5244; margin: 6pt 0 0; }
.legend { color: #6B6354; font-size: 8.5pt; margin: 2pt 0 0; }
a { color: #8A5800; word-break: break-all; }
.empty { color: #6B6354; font-style: italic; }
footer { margin-top: 18pt; padding-top: 6pt; border-top: 1pt solid #E3DBCB; color: #6B6354; font-size: 8.5pt; }
`;

const TRIP_WORDS: Record<Trip, { ok: string; lost: string; skip: string }> = {
  ida: { ok: 'cogido', lost: 'no lo encuentro', skip: 'no se lleva' },
  vuelta: { ok: 'recogido', lost: 'no ha vuelto', skip: 'no se recoge' },
};

function statusCell(r: MaterialRow): string {
  switch (r.state) {
    case 'ok':
      return '<td class="st ok">✓</td>';
    case 'lost':
      return '<td class="st lost">?</td>';
    case 'skip':
      return '<td class="st skip">—</td>';
    default:
      return '<td class="st"><span class="box"></span></td>';
  }
}

function materialTable(rows: MaterialRow[], trip: Trip): string {
  const w = TRIP_WORDS[trip];
  return `<table>${rows
    .map((r) => {
      const notes = [
        r.state === 'lost' ? w.lost : r.state === 'skip' ? w.skip : '',
        r.mark?.note ?? '',
        r.item.note ?? '',
      ].filter(Boolean);
      return `<tr class="${(r.state === 'ok' && !r.partial) || r.state === 'skip' ? 'done' : ''}">${statusCell(r)}<td>${esc(r.item.name)}${
        r.item.extra ? ' <small>(añadido)</small>' : ''
      }${notes.length ? `<span class="note">${esc(notes.join(' · '))}</span>` : ''}</td><td class="cat">${esc(
        categoryLabel(r.item.cat),
      )}</td><td class="units">${esc(unitsLabel(r))}</td><td class="by">${esc(r.mark?.by)}</td></tr>`;
    })
    .join('')}</table>`;
}

function legend(trip: Trip): string {
  const w = TRIP_WORDS[trip];
  return `<p class="legend">✓ ${w.ok} · ? ${w.lost} · — ${w.skip} · <span class="box"></span> pendiente</p>`;
}

function materialSection(
  m: Montaje,
  trip: Trip,
  o: { onlyMissing?: boolean; heading: string },
): string {
  const groups = siteGroups(m, trip, { onlyMissing: o.onlyMissing });
  if (!groups.length) {
    return `<h2>${esc(o.heading)}</h2><p class="empty">${
      o.onlyMissing ? 'No falta nada.' : 'Aún no hay material.'
    }</p>`;
  }
  return `<h2>${esc(o.heading)}</h2>${legend(trip)}${groups
    .map(
      (g) =>
        `<h3>${esc(g.site)} <small>${doneOf(g.stats)} de ${g.stats.total - g.stats.skip}</small></h3>${materialTable(
          g.rows,
          trip,
        )}`,
    )
    .join('')}`;
}

function lostAlert(m: Montaje, trip: Trip): string {
  const lost = siteGroups(m, trip).flatMap((g) =>
    g.rows.filter((r) => r.state === 'lost'),
  );
  if (!lost.length) return '';
  const title =
    trip === 'ida'
      ? `${lost.length === 1 ? 'No aparece' : 'No aparecen'} (${lost.length})`
      : `No ha${lost.length === 1 ? '' : 'n'} vuelto (${lost.length})`;
  return `<div class="alert"><b>${title}</b><ul>${lost
    .map(
      (r) =>
        `<li>${esc(r.item.name)} · ${esc(r.item.site)}${
          r.mark?.note ? ` — ${esc(r.mark.note)}` : ''
        }</li>`,
    )
    .join('')}</ul></div>`;
}

function teamBlock(
  m: Montaje,
  teamId: string,
  phases: WorkPhase[],
  o: { onlyPending?: boolean } = {},
): string {
  const team = m.teams.find((t) => t.id === teamId);
  if (!team) return '';
  const nameOf = (id?: string) => m.teams.find((t) => t.id === id)?.name;
  const parts = phases
    .map((phase) => {
      const tasks = teamTasks(m, team.id, phase).filter(
        (t) => !o.onlyPending || !m.taskMarks[t.id],
      );
      if (!tasks.length) return '';
      const s = teamStats(m, team.id, phase);
      return `<p class="phase">${phase === 'montaje' ? 'Montaje' : 'Desmontaje'} · ${s.done} de ${s.total}</p><table>${tasks
        .map((t) => {
          const done = m.taskMarks[t.id];
          const extra = [
            t.with ? `con ${nameOf(t.with) ?? ''}` : '',
            t.note ?? '',
          ].filter(Boolean);
          return `<tr class="${done ? 'done' : ''}">${
            done
              ? '<td class="st ok">✓</td>'
              : '<td class="st"><span class="box"></span></td>'
          }<td>${esc(t.text)}${
            extra.length
              ? `<span class="note">${esc(extra.join(' · '))}</span>`
              : ''
          }</td><td class="by">${esc(done?.by)}</td></tr>`;
        })
        .join('')}</table>`;
    })
    .join('');
  if (o.onlyPending && !parts) return '';
  const now = teamStats(m, team.id, phases[0]);
  return `<div class="team"><h4>${esc(team.name)}${
    now.total ? `<small>${pctLabel(now.pct)}</small>` : ''
  }</h4>${
    team.people.length
      ? `<p class="people">${esc(team.people.join(' · '))}</p>`
      : ''
  }${team.functions && !o.onlyPending ? `<p class="fn">${esc(team.functions)}</p>` : ''}${parts}</div>`;
}

function docsSection(m: Montaje): string {
  if (!m.docs.length && !m.notes.length) return '';
  const links = m.docs
    .map((d) => {
      const safe = /^https?:\/\//i.test(d.url);
      return `<li>${esc(d.title)}: ${
        safe ? `<a href="${esc(d.url)}">${esc(d.url)}</a>` : esc(d.url)
      }</li>`;
    })
    .join('');
  const notes = m.notes.map((n) => `<li>${esc(n.text)}</li>`).join('');
  return `<h2>Documentación y notas</h2>${links ? `<ul>${links}</ul>` : ''}${
    notes ? `<ul>${notes}</ul>` : ''
  }`;
}

export function buildReportHtml(
  meta: Pick<MontajeMeta, 'title' | 'date' | 'place'>,
  m: Montaje,
  kind: ReportKind,
  now: Date,
): string {
  const phase = m.phase;
  const trip = tripOf(phase);
  const s = statsOf(m, trip);
  const tasks = allTaskStats(m, phase);
  const phaseWord = phase === 'montaje' ? 'Montaje' : 'Desmontaje';
  const sub = [dateLabel(meta.date), meta.place, phaseWord]
    .filter(Boolean)
    .map((x) => esc(x))
    .join(' · ');

  const stats = `<div class="stats">
<div class="stat"><b>${s.total ? pctLabel(s.pct) : '—'}</b><span>Material ${trip === 'ida' ? 'cogido' : 'recogido'}</span></div>
<div class="stat"><b>${s.pending}</b><span>Pendiente${s.pending === 1 ? '' : 's'}</span></div>
<div class="stat${s.lost ? ' warn' : ''}"><b>${s.lost}</b><span>${trip === 'ida' ? 'No aparece' : 'Sin volver'}</span></div>
<div class="stat"><b>${tasks.total ? pctLabel(tasks.pct) : '—'}</b><span>Tareas de ${phaseWord.toLowerCase()}</span></div>
</div><p class="line">${esc(summaryLine(s, trip))}</p>`;

  let body = '';
  if (kind === 'resumen') {
    body =
      stats +
      lostAlert(m, trip) +
      materialSection(m, trip, { heading: 'Material' }) +
      (m.teams.length
        ? `<h2>Equipos</h2>${m.teams.map((t) => teamBlock(m, t.id, [phase])).join('')}`
        : '') +
      docsSection(m);
  } else if (kind === 'falta') {
    const pendingTeams = m.teams
      .map((t) => teamBlock(m, t.id, [phase], { onlyPending: true }))
      .join('');
    body =
      stats +
      lostAlert(m, trip) +
      materialSection(m, trip, {
        onlyMissing: true,
        heading: trip === 'ida' ? 'Material por coger' : 'Material por recoger',
      }) +
      `<h2>Tareas por hacer</h2>${pendingTeams || '<p class="empty">No queda ninguna.</p>'}`;
  } else if (kind === 'material') {
    body = materialSection(m, trip, {
      heading: `Material · ${trip === 'ida' ? 'ida (coger)' : 'vuelta (recoger)'}`,
    });
  } else {
    const other: WorkPhase = phase === 'montaje' ? 'desmontaje' : 'montaje';
    body = m.teams.length
      ? m.teams.map((t) => teamBlock(m, t.id, [phase, other])).join('')
      : '<p class="empty">Aún no hay equipos.</p>';
  }

  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(
    reportFileName(kind, phase, meta.title),
  )}</title><style>${CSS}</style></head><body><header><div class="kicker">${esc(
    reportTitle(kind, phase),
  )}</div><h1>${esc(meta.title)}</h1><div class="sub">${sub}</div></header>${body}<footer>MCM Cantoral · Equipo técnico · ${esc(
    generatedLabel(now),
  )}</footer></body></html>`;
}

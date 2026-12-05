import { parseMontaje } from '@/services/montaje/model';
import {
  buildReportHtml,
  esc,
  generatedLabel,
  reportFileName,
  reportOptions,
  reportTitle,
} from '@/services/montaje/report';

const RAW = {
  v: 1,
  phase: 'montaje',
  items: {
    a: {
      name: 'Micro <inalámbrico>',
      units: 4,
      site: 'Iglesia',
      cat: 'audio',
      order: 1,
    },
    b: {
      name: 'Mesa de mezclas',
      units: 1,
      site: 'Almacén',
      cat: 'audio',
      order: 2,
    },
    c: {
      name: 'Cable XLR',
      units: 12,
      site: 'Iglesia',
      cat: 'cables',
      order: 3,
    },
  },
  marks: {
    ida: {
      a: { s: 'ok', n: 3, by: 'DP', at: 10 },
      b: { s: 'lost', note: 'Se la llevó FOH', at: 11 },
    },
  },
  teams: {
    t1: {
      name: 'Escenario',
      functions: 'Montar tarima',
      people: ['Ana', 'Luis'],
      order: 1,
    },
  },
  tasks: {
    k1: { team: 't1', phase: 'montaje', text: 'Montar tarima', order: 1 },
    k2: { team: 't1', phase: 'montaje', text: 'Poner atriles', order: 2 },
    k3: { team: 't1', phase: 'desmontaje', text: 'Recoger tarima', order: 3 },
  },
  taskMarks: { k1: { by: 'AN', at: 20 } },
  docs: {
    d1: { title: 'Rider', url: 'https://drive.example/rider', order: 1 },
    d2: { title: 'Raro', url: 'javascript:alert(1)', order: 2 },
  },
  notes: { n1: { text: 'El cuadro está detrás del altar', at: 5 } },
};

const META = {
  title: 'Villancicos 2026',
  date: '2026-12-19',
  place: 'San Juan',
};
const NOW = new Date(2026, 11, 5, 18, 40);
const m = () => parseMontaje('vs26', RAW);

describe('informes del montaje', () => {
  it('ofrece los cuatro informes, con el nombre de la vuelta en desmontaje', () => {
    expect(reportOptions('montaje').map((o) => o.kind)).toEqual([
      'resumen',
      'falta',
      'material',
      'equipos',
    ]);
    expect(reportTitle('falta', 'montaje')).toBe('Lo que falta');
    expect(reportTitle('falta', 'desmontaje')).toBe('Lo que no ha vuelto');
  });

  it('el fichero se llama como el informe y el montaje, sin caracteres raros', () => {
    expect(reportFileName('falta', 'montaje', 'Villancicos 2026')).toBe(
      'Lo que falta · Villancicos 2026',
    );
    expect(reportFileName('material', 'montaje', 'A/B: "x"?')).toBe(
      'Lista de material · AB x',
    );
  });

  it('escapa el HTML', () => {
    expect(esc('<b>"&"</b>')).toBe('&lt;b&gt;&quot;&amp;&quot;&lt;/b&gt;');
    const html = buildReportHtml(META, m(), 'material', NOW);
    expect(html).toContain('Micro &lt;inalámbrico&gt;');
    expect(html).not.toContain('<inalámbrico>');
  });

  it('todo el montaje: cabecera, cifras, lo que no aparece, equipos y enlaces', () => {
    const html = buildReportHtml(META, m(), 'resumen', NOW);
    expect(html).toContain('<h1>Villancicos 2026</h1>');
    expect(html).toContain('19 dic 2026 · San Juan · Montaje');
    expect(html).toContain('Mesa de mezclas');
    expect(html).toContain('Se la llevó FOH');
    expect(html).toContain('Escenario');
    expect(html).toContain('href="https://drive.example/rider"');
    // Un enlace que no es web no se convierte en enlace.
    expect(html).not.toContain('href="javascript');
    expect(html).toContain('MCM Cantoral · Equipo técnico · 5 dic 2026, 18:40');
  });

  it('lo que falta: sin lo cogido y solo las tareas pendientes', () => {
    const html = buildReportHtml(META, m(), 'falta', NOW);
    expect(html).toContain('Cable XLR');
    expect(html).toContain('Mesa de mezclas');
    expect(html).toContain('Poner atriles');
    expect(html).not.toContain('Montar tarima</td>');
  });

  it('equipos y tareas: las dos fases', () => {
    const html = buildReportHtml(META, m(), 'equipos', NOW);
    expect(html).toContain('Montar tarima');
    expect(html).toContain('Recoger tarima');
    expect(html).toContain('Ana · Luis');
  });

  it('fecha del pie', () => {
    expect(generatedLabel(new Date(2026, 0, 2, 9, 5))).toBe(
      '2 ene 2026, 09:05',
    );
  });
});

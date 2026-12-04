/**
 * Las marcas de «empieza» y «solo» por canción (`utils/songLeads.ts`): lo
 * que se apuntaba con un emoji en la hoja de papel.
 */
import {
  hasLeads,
  leadsA11y,
  leadsMarks,
  leadsOf,
  leadsText,
  parseLeadList,
  toggleLead,
} from '@/utils/songLeads';
import {
  __resetSongNavLists,
  getSongNavList,
  putSongNavList,
} from '@/utils/songNavList';

describe('songLeads', () => {
  it('limpia lo que llega: solo instrumentos conocidos, sin repetir', () => {
    expect(parseLeadList(['viento', 'kazoo', 'guitarra', 'viento'])).toEqual([
      'guitarra',
      'viento',
    ]);
    expect(parseLeadList([])).toBeUndefined();
    expect(parseLeadList('viento')).toBeUndefined();
    expect(leadsOf({ intro: [], solo: ['bajo'] })).toEqual({ solo: ['bajo'] });
  });

  it('poner y quitar', () => {
    const a = toggleLead(undefined, 'intro', 'viento');
    expect(a).toEqual({ intro: ['viento'] });
    const b = toggleLead(a, 'solo', 'guitarra');
    expect(b).toEqual({ intro: ['viento'], solo: ['guitarra'] });
    expect(toggleLead(b, 'intro', 'viento')).toEqual({ solo: ['guitarra'] });
    expect(hasLeads(toggleLead(a, 'intro', 'viento'))).toBe(false);
  });

  it('cómo se lee', () => {
    const l = {
      intro: ['viento' as const],
      solo: ['guitarra' as const, 'bajo' as const],
    };
    expect(leadsText(l)).toBe('empieza 🎺 · solo 🎸 bajo');
    expect(leadsMarks(l)).toBe('🎺 🎸 bajo');
    expect(leadsA11y(l)).toBe('empieza viento; solo de guitarras y bajos');
    expect(leadsText(undefined)).toBe('');
  });
});

describe('la lista del Atril con marcas', () => {
  it('marcar una canción da otra lista (si no, la ruta no cambia)', () => {
    __resetSongNavLists();
    const list = [
      { filename: 'a.cho', title: 'A' },
      { filename: 'b.cho', title: 'B' },
    ];
    const id = putSongNavList(list);
    expect(putSongNavList([...list])).toBe(id);
    const marked = [list[0], { ...list[1], intro: ['viento' as const] }];
    const id2 = putSongNavList(marked);
    expect(id2).not.toBe(id);
    expect(getSongNavList(id2)?.[1].intro).toEqual(['viento']);
  });
});

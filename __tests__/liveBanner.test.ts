/**
 * La banda del directo en el repertorio (05/12/2026): habla el idioma del
 * directo y nunca enseña la CLAVE (`ensayos-2026`) ni el «Tono: original»
 * de la banda vieja de MCM App.
 */
import { liveBannerText } from '@/utils/liveNowPlaying';

describe('liveBannerText', () => {
  it('quien dirige: el nombre, la canción que suena y cuántos le siguen', () => {
    const t = liveBannerText({
      role: 'master',
      name: 'Ensayos 2026',
      nowTitle: '3. Feliz Navidad',
      following: 12,
    });
    expect(t.title).toBe('Diriges · Ensayos 2026');
    expect(t.detail).toBe('Ahora: Feliz Navidad · 12 te siguen');
    expect(liveBannerText({ role: 'master', following: 1 }).detail).toBe(
      'Abre una canción para empezar · 1 te sigue',
    );
  });

  it('quien sigue: a quién, el nombre y la canción', () => {
    const t = liveBannerText({
      role: 'follower',
      name: 'Coro Consolación Castellón',
      masterName: 'David',
      nowTitle: 'Noche de paz',
    });
    expect(t.title).toBe('Sigues a David');
    expect(t.detail).toBe('Coro Consolación Castellón · Ahora: Noche de paz');
    expect(
      liveBannerText({ role: 'follower', free: true, masterName: 'David' })
        .title,
    ).toBe('Vas por libre');
  });

  it('sin nombre no inventa nada (ni la clave ni el tono)', () => {
    const t = liveBannerText({ role: 'master', name: '  ', following: 0 });
    expect(t.title).toBe('Diriges el directo');
    expect(`${t.title} ${t.detail}`).not.toMatch(/tono|ensayos-2026|líder/i);
  });
});

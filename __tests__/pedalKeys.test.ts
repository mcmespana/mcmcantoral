import {
  clampLongPressMs,
  createEdgeConfirm,
  createPedalGesture,
  edgeHint,
  createVolumeGesture,
  keyToAction,
  normalizeKeyCode,
  volumeAllowedRemotely,
  type PedalAction,
} from '@/utils/pedalKeys';

describe('mapeo de teclas', () => {
  it.each([
    'ArrowRight',
    'ArrowDown',
    'PageDown',
    'Space',
    'Enter',
    'NumpadEnter',
  ])('%s = next', (k) => expect(keyToAction(k)).toBe('next'));
  it.each(['ArrowLeft', 'ArrowUp', 'PageUp'])('%s = prev', (k) =>
    expect(keyToAction(k)).toBe('prev'),
  );
  it('ignora el resto de teclas', () => {
    expect(keyToAction('KeyA')).toBeNull();
    expect(keyToAction('Escape')).toBeNull();
    expect(keyToAction(null)).toBeNull();
  });
  it('normaliza códigos numéricos de iOS y Android y alias', () => {
    expect(normalizeKeyCode('79', 'ios')).toBe('ArrowRight');
    expect(normalizeKeyCode('78', 'ios')).toBe('PageDown');
    expect(normalizeKeyCode('21', 'android')).toBe('ArrowLeft');
    expect(normalizeKeyCode('93', 'android')).toBe('PageDown');
    expect(keyToAction('62', 'android')).toBe('next');
    expect(keyToAction('75', 'ios')).toBe('prev');
    expect(normalizeKeyCode(' ')).toBe('Space');
    expect(normalizeKeyCode('Right')).toBe('ArrowRight');
    expect(normalizeKeyCode('999', 'ios')).toBe('999');
    expect(normalizeKeyCode('79', 'web')).toBe('79');
  });
  it('acota la pulsación larga', () => {
    expect(clampLongPressMs(50)).toBe(300);
    expect(clampLongPressMs(99999)).toBe(1500);
    expect(clampLongPressMs('x')).toBe(600);
    expect(clampLongPressMs(800)).toBe(800);
  });
});

describe('pulsación corta y larga', () => {
  function setup(ms = 600) {
    jest.useFakeTimers();
    const out: PedalAction[] = [];
    const g = createPedalGesture({
      longPressMs: () => ms,
      onAction: (a) => out.push(a),
    });
    return { g, out };
  }
  afterEach(() => jest.useRealTimers());

  it('corta: sale al soltar', () => {
    const { g, out } = setup();
    g.press('ArrowRight');
    expect(out).toEqual([]);
    jest.advanceTimersByTime(200);
    g.release('ArrowRight');
    expect(out).toEqual(['next']);
  });
  it('larga: sale al umbral y no se repite al soltar', () => {
    const { g, out } = setup();
    g.press('PageUp');
    jest.advanceTimersByTime(599);
    expect(out).toEqual([]);
    jest.advanceTimersByTime(1);
    expect(out).toEqual(['prevSong']);
    g.release('PageUp');
    expect(out).toEqual(['prevSong']);
  });
  it('larga hacia delante', () => {
    const { g, out } = setup(400);
    g.press('Enter');
    jest.advanceTimersByTime(400);
    expect(out).toEqual(['nextSong']);
  });
  it('ignora repeticiones del teclado y teclas que no son del pedal', () => {
    const { g, out } = setup();
    g.press('ArrowRight');
    g.press('ArrowRight', true);
    g.press('ArrowRight', true);
    g.press('KeyA');
    g.release('KeyA');
    g.release('ArrowRight');
    expect(out).toEqual(['next']);
  });
  it('umbral 0 desactiva la larga: sale al pulsar', () => {
    const { g, out } = setup(0);
    g.press('Space');
    expect(out).toEqual(['next']);
    g.press('Space', true);
    g.release('Space');
    expect(out).toEqual(['next']);
  });
  // iPad + iRig BlueTurn (19/12/2026): si la suelta se iba a otra vista, la
  // tecla quedaba «abajo» para siempre y el pedal no volvía a responder.
  it('una pulsación nueva sin la suelta de la anterior: cuentan las dos', () => {
    const { g, out } = setup();
    g.press('ArrowDown');
    jest.advanceTimersByTime(100);
    g.press('ArrowDown');
    g.release('ArrowDown');
    g.press('ArrowUp');
    g.release('ArrowUp');
    expect(out).toEqual(['next', 'next', 'prev']);
  });
  it('repeticiones a su ritmo: se ignoran aunque se alargue la pulsación', () => {
    const { g, out } = setup();
    g.press('ArrowDown');
    jest.advanceTimersByTime(500);
    g.press('ArrowDown', true); // la primera, tras el retardo del sistema
    for (let i = 0; i < 20; i++) {
      jest.advanceTimersByTime(50);
      g.press('ArrowDown', true);
    }
    g.release('ArrowDown');
    expect(out).toEqual(['nextSong']);
  });
  // Dos pulsaciones muy seguidas (19/12/2026): la hoja marcaba «repetida»
  // la siguiente porque no vio soltarse la anterior, y se ignoraban todas.
  it('una «repetición» que llega tarde es otra pulsación: no bloquea', () => {
    const { g, out } = setup();
    g.press('ArrowDown'); // su suelta se perdió
    jest.advanceTimersByTime(700); // sale la larga
    for (let i = 0; i < 3; i++) {
      jest.advanceTimersByTime(1200);
      g.press('ArrowDown', true);
      g.release('ArrowDown');
    }
    expect(out).toEqual(['nextSong', 'next', 'next', 'next']);
  });
  it('tras una larga sin suelta, la siguiente pulsación vuelve a valer', () => {
    const { g, out } = setup();
    g.press('ArrowDown');
    jest.advanceTimersByTime(600);
    expect(out).toEqual(['nextSong']);
    g.press('ArrowDown');
    g.release('ArrowDown');
    expect(out).toEqual(['nextSong', 'next']);
  });
  it('cancel descarta la pulsación pendiente', () => {
    const { g, out } = setup();
    g.press('ArrowLeft');
    g.cancel();
    jest.advanceTimersByTime(2000);
    g.release('ArrowLeft');
    expect(out).toEqual([]);
  });
});

describe('fin de la canción: pulsar otra vez', () => {
  function setup() {
    let t = 0;
    const e = createEdgeConfirm(() => t, 4000);
    return { e, at: (ms: number) => (t = ms) };
  }
  it('la primera avisa y la segunda, en el mismo sentido, cambia', () => {
    const { e, at } = setup();
    expect(e.hit(1)).toBe('arm');
    at(1500);
    expect(e.hit(1)).toBe('go');
    // Y vuelta a empezar.
    expect(e.hit(1)).toBe('arm');
  });
  it('fuera de tiempo, otra vez aviso', () => {
    const { e, at } = setup();
    e.hit(1);
    at(4001);
    expect(e.hit(1)).toBe('arm');
  });
  it('en el otro sentido no cuenta', () => {
    const { e } = setup();
    e.hit(1);
    expect(e.hit(-1)).toBe('arm');
    expect(e.hit(1)).toBe('arm');
  });
  it('un paso atrás anula la espera; uno hacia delante no', () => {
    const { e } = setup();
    e.hit(1);
    e.step(1);
    expect(e.hit(1)).toBe('go');
    e.hit(1);
    e.step(-1);
    expect(e.hit(1)).toBe('arm');
  });
  it('reset la olvida', () => {
    const { e } = setup();
    e.hit(-1);
    e.reset();
    expect(e.hit(-1)).toBe('arm');
  });
  it('textos', () => {
    expect(edgeHint(1, true)).toMatch(/otra vez.*siguiente/);
    expect(edgeHint(-1, true)).toMatch(/otra vez.*anterior/);
    expect(edgeHint(1, false)).toBe('No hay canción siguiente');
    expect(edgeHint(-1, false)).toBe('No hay canción anterior');
  });
});

describe('volumen como pedal', () => {
  function setup() {
    const set = jest.fn();
    const g = createVolumeGesture({ setVolume: set });
    return { g, set };
  }

  it('subir = next, bajar = prev, y re-centra a 0,5 tras cada una', () => {
    const { g, set } = setup();
    g.recenter();
    expect(set).toHaveBeenLastCalledWith(0.5);
    expect(g.onVolume(0.5)).toBeNull(); // eco del re-centrado inicial
    expect(g.onVolume(0.5625)).toBe('next');
    expect(set).toHaveBeenCalledTimes(2);
    expect(set).toHaveBeenLastCalledWith(0.5);
    expect(g.onVolume(0.5)).toBeNull(); // eco ignorado
    expect(g.onVolume(0.4375)).toBe('prev');
    expect(set).toHaveBeenCalledTimes(3);
  });

  it('iOS con el volumen al tope: tras activar queda a media escala y «subir» llega', () => {
    const { g, set } = setup();
    g.recenter(); // el sistema estaba a 1.0; lo dejamos en 0.5
    expect(set).toHaveBeenCalledWith(0.5);
    expect(g.onVolume(0.5)).toBeNull();
    expect(g.onVolume(0.5625)).toBe('next');
  });

  it('varias pulsaciones seguidas antes del eco no se pierden', () => {
    const { g } = setup();
    g.recenter();
    expect(g.onVolume(0.5625)).toBe('next'); // sin eco intermedio
    expect(g.onVolume(0.4375)).toBe('prev');
  });

  it('en el último escalón (Android 1/15) también detecta la dirección', () => {
    const { g } = setup();
    g.recenter();
    g.onVolume(0.5);
    expect(g.onVolume(0.5 + 1 / 15)).toBe('next');
    g.onVolume(0.5);
    expect(g.onVolume(0.5 - 1 / 15)).toBe('prev');
  });

  it('ignora valores no numéricos', () => {
    const { g } = setup();
    expect(g.onVolume(NaN)).toBeNull();
  });
});

describe('interruptor remoto', () => {
  const cfg = { volumeButtons: { ios: false, android: true } };
  it('por plataforma', () => {
    expect(volumeAllowedRemotely(cfg, 'ios')).toBe(false);
    expect(volumeAllowedRemotely(cfg, 'android')).toBe(true);
    expect(volumeAllowedRemotely(cfg, 'web')).toBe(false);
  });
});

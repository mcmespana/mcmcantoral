/**
 * Lo que toca cada uno en la canción abierta: la guitarra con su cejilla, el
 * piano en tono real, la trompeta en lo suyo. Si esto falla, en pleno
 * directo alguien lee unos acordes que no suenan con los demás, o cambia para
 * todos lo que creía cambiar solo para sí.
 */
import { act, renderHook } from '@testing-library/react-native';
import { useSongVoicing, voicingText } from '@/hooks/useSongVoicing';
import type { Instrumento } from '@/services/live/protocol';
import type { Parts, PlayPrefs, Voicing } from '@/utils/songVoicing';

interface Input {
  filename?: string;
  key?: string;
  songCapo?: number;
  base?: Voicing;
  parts?: Parts;
  prefs?: PlayPrefs;
  editable?: boolean;
}

/** La canción está en SOL con cejilla 5 (suena DO), salvo que se diga otra. */
async function mount(initial: Input = {}) {
  const onSetPart = jest.fn<void, [Instrumento, Voicing | null]>();
  const hook = await renderHook(
    (i: Input) =>
      useSongVoicing({
        filename: 'noche.cho',
        key: 'G',
        songCapo: 5,
        notation: 'ES',
        base: { transpose: 0, capo: 5 },
        parts: undefined,
        prefs: { inst: [] },
        editable: true,
        ...i,
        onSetPart,
      }),
    { initialProps: initial },
  );
  return { ...hook, onSetPart };
}

describe('la cabecera de la hoja', () => {
  it('la guitarra ve lo de todos, sin avisos', async () => {
    const { result } = await mount({ prefs: { inst: ['guitarra'] } });
    expect(result.current.view).toMatchObject({ transpose: 0, capo: 5 });
    expect(result.current.header).toEqual({
      strikeKey: true,
      capoWas: undefined,
      forAll: undefined,
      voicingWarn: false,
    });
  });

  it('el piano ve el tono real y, al lado, lo que llevan los demás', async () => {
    const { result } = await mount({ prefs: { inst: ['teclado'] } });
    expect(result.current.view).toMatchObject({ transpose: 5, capo: 0 });
    // Lo tachado es para cuando se cambia para todos, no para «lo mío».
    expect(result.current.header).toMatchObject({
      strikeKey: false,
      forAll: 'SOL C/5',
      voicingWarn: false,
    });
  });

  it('si se cambia la cejilla para todos, la de antes sale tachada', async () => {
    const { result } = await mount({ base: { transpose: 0, capo: 3 } });
    expect(result.current.header.capoWas).toBe(5);
    // A quien ve lo suyo no: su cejilla no es esa.
    const piano = await mount({
      base: { transpose: 0, capo: 3 },
      prefs: { inst: ['teclado'] },
    });
    expect(piano.result.current.header.capoWas).toBeUndefined();
  });

  it('una parte que suena en otro tono lleva su aviso', async () => {
    const { result } = await mount({
      parts: { teclado: { transpose: 7, capo: 0 } },
      prefs: { inst: ['teclado'] },
    });
    expect(result.current.header.voicingWarn).toBe(true);
  });

  it('el tono se lee con su cejilla, y sin tono conocido no se inventa', () => {
    expect(voicingText('G', { transpose: 2, capo: 3 }, 'ES')).toBe('LA C/3');
    expect(voicingText('Am', { transpose: 0, capo: 0 }, 'EN')).toBe('Am');
    expect(voicingText(undefined, { transpose: 2, capo: 3 }, 'ES')).toBe('C/3');
  });
});

describe('¿Para quién?', () => {
  it('empieza en «todos» si no hay nada propio, y en lo tuyo si lo hay', async () => {
    const prefs: PlayPrefs = { inst: ['teclado'] };
    const none = await mount({ prefs });
    expect(none.result.current.scope?.value).toBe('todos');
    expect(none.result.current.scope?.sheet).toBeNull();
    const own = await mount({
      prefs,
      parts: { teclado: { transpose: 5, capo: 0 } },
    });
    expect(own.result.current.scope?.value).toBe('teclado');
  });

  it('en una canción de fuera del repertorio no se ofrece: no habría dónde guardarlo', async () => {
    const { result } = await mount({
      editable: false,
      prefs: { inst: ['teclado'] },
      parts: { teclado: { transpose: 5, capo: 0 } },
    });
    expect(result.current.scope).toBeUndefined();
  });

  it('elegir un instrumento cambia solo su parte, partiendo de lo que ya ve', async () => {
    const { result, onSetPart } = await mount();
    await act(async () => result.current.scope!.onChange('teclado'));
    const { scope } = result.current;
    // SOL C/5 para quien no usa cejilla: DO (+5), sin cejilla.
    expect(scope!.sheet).toMatchObject({ transpose: 5, capoOverride: 0 });
    scope!.sheet!.setTranspose(7);
    expect(onSetPart).toHaveBeenLastCalledWith('teclado', {
      transpose: -5,
      capo: 0,
    });
    scope!.sheet!.setCapo(2);
    expect(onSetPart).toHaveBeenLastCalledWith('teclado', {
      transpose: 5,
      capo: 2,
    });
  });

  it('«la cejilla de la canción» vuelve a la del cantoral, no a cero', async () => {
    const { result, onSetPart } = await mount({
      prefs: { inst: ['guitarra'] },
      parts: { guitarra: { transpose: 2, capo: 3 } },
    });
    const sheet = result.current.scope!.sheet!;
    expect(sheet.capoOverride).toBe(3);
    sheet.setCapo(null);
    expect(onSetPart).toHaveBeenLastCalledWith('guitarra', {
      transpose: 2,
      capo: 5,
    });
  });

  it('al pasar de canción no se queda puesto el instrumento de la anterior', async () => {
    const { result, rerender } = await mount({ filename: 'noche.cho' });
    await act(async () => result.current.scope!.onChange('viento'));
    expect(result.current.scope!.value).toBe('viento');
    await rerender({ filename: 'paz.cho' });
    expect(result.current.scope!.value).toBe('todos');
  });

  it('dice si la parte suena con los demás o hay que revisarla', async () => {
    const prefs: PlayPrefs = { inst: ['teclado'] };
    const good = await mount({
      prefs,
      parts: { teclado: { transpose: 5, capo: 0 } },
    });
    expect(good.result.current.scope).toMatchObject({
      warn: false,
      note: 'Suena DO, como todos.',
    });
    const bad = await mount({
      prefs,
      parts: { teclado: { transpose: 7, capo: 0 } },
    });
    expect(bad.result.current.scope).toMatchObject({
      warn: true,
      note: 'Suena RE; todos, DO. Revisa.',
    });
  });

  it('quitar lo propio solo se ofrece si lo hay, y quita lo de ese instrumento', async () => {
    const { result, onSetPart } = await mount({
      prefs: { inst: ['teclado'] },
      parts: {
        teclado: { transpose: 5, capo: 0 },
        viento: { transpose: 5, capo: 0 },
      },
    });
    expect(result.current.scope!.withParts).toEqual(['teclado', 'viento']);
    result.current.scope!.onClear!();
    expect(onSetPart).toHaveBeenLastCalledWith('teclado', null);
    await act(async () => result.current.scope!.onChange('viento'));
    result.current.scope!.onClear!();
    expect(onSetPart).toHaveBeenLastCalledWith('viento', null);
    await act(async () => result.current.scope!.onChange('bajo'));
    expect(result.current.scope!.onClear).toBeUndefined();
  });
});

/**
 * Hojas nativas (`components/sheet/`): las ~50 hojas de la app son la del
 * sistema en iOS y Android (usuario e Izan, 8/12/2026). Lo que se puede
 * romper sin enterarse:
 *
 *  1. Encadenar hojas en iOS: «cierra esta y abre aquella» (toque largo →
 *     «Un apunte», lista de apuntes → un apunte). Si la segunda se presenta
 *     antes de que la primera se haya ido, iOS no saca ninguna. Lo evita
 *     `sheetQueue`: una hoja hermana cada vez.
 *  2. `onCloseComplete` una vez por cierre, cuando el sistema confirma que la
 *     hoja se ha ido (o por tiempo si ese aviso no llega: la cola no se puede
 *     quedar atascada).
 *  3. En tests y en web no hay hoja nativa: `BottomSheet` usa la de siempre.
 */
import React, { useEffect } from 'react';
import { act, create } from 'react-test-renderer';
import { createSheetQueue } from '@/components/sheet/sheetQueue';
import {
  DISMISS_SAFETY_MS,
  useNativeSheetLifecycle,
} from '@/components/sheet/useNativeSheetLifecycle';
import { nativeSheetsAvailable } from '@/components/sheet/NativeSheet';

describe('sheetQueue', () => {
  it('la segunda hoja espera a que la primera se vaya del todo', () => {
    const q = createSheetQueue();
    const a = jest.fn();
    const b = jest.fn();
    const ta = q.request(a);
    const tb = q.request(b);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).not.toHaveBeenCalled();
    ta.release();
    expect(b).toHaveBeenCalledTimes(1);
    tb.release();
    expect(q.busy()).toBe(false);
  });

  it('una petición que se suelta antes de su turno sale de la cola', () => {
    const q = createSheetQueue();
    const ta = q.request(jest.fn());
    const b = jest.fn();
    const c = jest.fn();
    q.request(b).release();
    q.request(c);
    ta.release();
    expect(b).not.toHaveBeenCalled();
    expect(c).toHaveBeenCalledTimes(1);
  });

  it('soltar dos veces no le quita el turno a otra hoja', () => {
    const q = createSheetQueue();
    const ta = q.request(jest.fn());
    const b = jest.fn();
    const c = jest.fn();
    q.request(b);
    q.request(c);
    ta.release();
    ta.release();
    expect(b).toHaveBeenCalledTimes(1);
    expect(c).not.toHaveBeenCalled();
  });
});

type Life = ReturnType<typeof useNativeSheetLifecycle>;

function Probe(props: {
  visible: boolean;
  onClose?: () => void;
  onCloseComplete?: () => void;
  outRef: { current: Life | null };
}) {
  const life = useNativeSheetLifecycle({
    visible: props.visible,
    nested: false,
    onClose: props.onClose ?? (() => {}),
    onCloseComplete: props.onCloseComplete,
  });
  const { outRef } = props;
  useEffect(() => {
    outRef.current = life;
  });
  return null;
}

describe('useNativeSheetLifecycle (iOS)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('cerrar una y abrir otra a la vez: la segunda sale cuando la primera se ha ido', () => {
    const a = { current: null as Life | null };
    const b = { current: null as Life | null };
    const doneA = jest.fn();
    let r!: ReturnType<typeof create>;
    act(() => {
      r = create(
        <>
          <Probe visible outRef={a} onCloseComplete={doneA} />
          <Probe visible={false} outRef={b} />
        </>,
      );
    });
    expect(a.current?.presented).toBe(true);
    act(() => {
      r.update(
        <>
          <Probe visible={false} outRef={a} onCloseComplete={doneA} />
          <Probe visible outRef={b} />
        </>,
      );
    });
    expect(a.current?.presented).toBe(false);
    expect(b.current?.presented).toBe(false);
    act(() => a.current?.onDismissed());
    expect(doneA).toHaveBeenCalledTimes(1);
    expect(b.current?.presented).toBe(true);
    act(() => r.unmount());
  });

  it('si el sistema no confirma el cierre, se da por cerrada (una sola vez)', () => {
    const a = { current: null as Life | null };
    const done = jest.fn();
    let r!: ReturnType<typeof create>;
    act(() => {
      r = create(<Probe visible outRef={a} onCloseComplete={done} />);
    });
    act(() => {
      r.update(<Probe visible={false} outRef={a} onCloseComplete={done} />);
    });
    act(() => jest.advanceTimersByTime(DISMISS_SAFETY_MS));
    expect(done).toHaveBeenCalledTimes(1);
    act(() => a.current?.onDismissed());
    expect(done).toHaveBeenCalledTimes(1);
    act(() => r.unmount());
  });

  it('bajarla con el dedo avisa al padre con onClose', () => {
    const a = { current: null as Life | null };
    const onClose = jest.fn();
    let r!: ReturnType<typeof create>;
    act(() => {
      r = create(<Probe visible outRef={a} onClose={onClose} />);
    });
    act(() => a.current?.onUserDismiss());
    expect(onClose).toHaveBeenCalledTimes(1);
    act(() => r.unmount());
  });
});

it('en tests (y en web) BottomSheet usa la hoja de siempre', () => {
  expect(nativeSheetsAvailable()).toBe(false);
});

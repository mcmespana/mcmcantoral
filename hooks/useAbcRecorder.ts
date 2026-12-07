/**
 * «🎤 Grabar» de la partitura (cola 4d): el micrófono del afinador
 * (`services/tuner/microphone`) y su detector (`FrameAnalyzer`) apuntan el
 * tono ~22 veces por segundo mientras se graba; al parar, `abcFromPitch`
 * (`utils/abcFromPitch.ts`) lo convierte en ABC cuadrado al tempo.
 *
 * Una sola voz: una trompeta, una flauta o alguien tarareando. Sin red.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getMicrophonePermission,
  isMicrophoneSupported,
  requestMicrophonePermission,
  startMicrophone,
} from '@/services/tuner/microphone';
import type { MicSession } from '@/services/tuner/types';
import { FrameAnalyzer } from '@/utils/tuner/detectPitch';
import { TRACKER_DEFAULTS } from '@/utils/tuner/pitchTracker';
import { frequencyToMidi } from '@/utils/tuner/notes';
import type { PitchSample } from '@/utils/abcFromPitch';
import { logger } from '@/utils/logger';

const CHUNK_SIZE = 2048;
const INTERVAL_MS = 45;

export type RecorderStatus =
  | 'idle'
  | 'starting'
  | 'recording'
  | 'denied'
  | 'unavailable';

export function useAbcRecorder() {
  const [status, setStatus] = useState<RecorderStatus>('idle');
  /** ¿Se oye algo ahora mismo? (para el «te estoy oyendo»). */
  const [hearing, setHearing] = useState(false);
  const sessionRef = useRef<MicSession | null>(null);
  const analyzerRef = useRef<FrameAnalyzer | null>(null);
  const samplesRef = useRef<PitchSample[]>([]);
  const lastRef = useRef(0);
  const t0Ref = useRef(0);
  const hearingRef = useRef(false);
  const startingRef = useRef(false);

  const onFrame = useCallback((samples: Float32Array, sampleRate: number) => {
    const a = (analyzerRef.current ??= new FrameAnalyzer());
    if (!a.feed(samples)) return;
    const now = Date.now();
    if (now - lastRef.current < INTERVAL_MS) return;
    lastRef.current = now;
    const f = a.analyze(sampleRate, now);
    const ok =
      f.frequency > 0 &&
      f.clarity >= TRACKER_DEFAULTS.minClarity &&
      f.rmsDb >= TRACKER_DEFAULTS.gateDb;
    samplesRef.current.push({
      time: now - t0Ref.current,
      midi: ok ? frequencyToMidi(f.frequency) : null,
    });
    if (ok !== hearingRef.current) {
      hearingRef.current = ok;
      setHearing(ok);
    }
  }, []);

  // Cada arranque lleva un número; parar (o cerrar la hoja) lo cambia, y un
  // arranque que aún esperaba el permiso o el micrófono se suelta al llegar.
  const genRef = useRef(0);

  const release = useCallback(() => {
    genRef.current += 1;
    sessionRef.current?.stop();
    sessionRef.current = null;
    analyzerRef.current?.reset();
    hearingRef.current = false;
    setHearing(false);
  }, []);

  /** Pide el micrófono si hace falta y empieza a apuntar. */
  const start = useCallback(async () => {
    if (sessionRef.current || startingRef.current) return;
    if (!isMicrophoneSupported()) {
      setStatus('unavailable');
      return;
    }
    startingRef.current = true;
    const gen = genRef.current;
    setStatus('starting');
    try {
      let p = await getMicrophonePermission();
      if (p === 'undetermined') p = await requestMicrophonePermission();
      if (gen !== genRef.current) return;
      if (p === 'denied') {
        setStatus('denied');
        return;
      }
      samplesRef.current = [];
      t0Ref.current = Date.now();
      const session = await startMicrophone({
        onFrame,
        frameSize: CHUNK_SIZE,
      });
      if (gen !== genRef.current) {
        session.stop();
        return;
      }
      sessionRef.current = session;
      setStatus('recording');
    } catch (e) {
      if (gen !== genRef.current) return;
      const code = (e as { code?: string })?.code;
      logger.warn('partitura: no se ha podido abrir el micrófono', e);
      setStatus(code === 'denied' ? 'denied' : 'unavailable');
    } finally {
      startingRef.current = false;
    }
  }, [onFrame]);

  /** Para (también un arranque a medias) y devuelve lo apuntado. */
  const stop = useCallback((): PitchSample[] => {
    release();
    setStatus('idle');
    const out = samplesRef.current;
    samplesRef.current = [];
    return out;
  }, [release]);

  // Al cerrar la hoja, se suelta el micrófono.
  useEffect(() => release, [release]);

  return { status, hearing, start, stop };
}

import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  useAudioStream,
  type AudioStreamBuffer,
} from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createVad, frameDb, PcmBuffer, shouldDecode, stepVad, TranscriptStabilizer, type VadState } from '../core';
import { useServices } from '../container';
import type { Transcript } from '../services/speech';

export type CapturePhase = 'idle' | 'recording' | 'processing' | 'stopped' | 'denied' | 'error';

export interface CaptureResult {
  uri: string | null;
  durationSec: number;
  /** Present when recognition already happened during capture (on-device). */
  transcript?: Transcript;
}

/** Common surface for the two capture strategies, so the practice UI doesn't care which runs. */
export interface Capture {
  kind: 'server' | 'on-device';
  phase: CapturePhase;
  elapsedSec: number;
  /** Live partial transcript (on-device only). */
  liveText: string;
  start: () => Promise<boolean>;
  stop: () => Promise<CaptureResult | null>;
}

interface Options {
  onSilence?: () => void;
}

async function ensureMic(): Promise<boolean> {
  const perm = await requestRecordingPermissionsAsync();
  if (!perm.granted) return false;
  await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
  return true;
}

/** Keeps the latest callback in a ref without touching refs during render. */
function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}

// ─── Server strategy: record m4a, send to the ASR service afterwards ───────────
const RECORDING_OPTIONS = { ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true };

export function useServerCapture(opts: Options = {}): Capture {
  const recorder = useAudioRecorder(RECORDING_OPTIONS);
  const state = useAudioRecorderState(recorder, 100);
  const [phase, setPhase] = useState<CapturePhase>('idle');
  const vad = useRef<VadState>(createVad());
  const fired = useRef(false);
  const onSilence = useLatest(opts.onSilence);

  useEffect(() => {
    if (phase !== 'recording' || !state.isRecording || state.metering === undefined || !onSilence.current) return;
    const r = stepVad(vad.current, state.metering, state.durationMillis);
    vad.current = r.state;
    if (r.decision === 'stop' && !fired.current) {
      fired.current = true;
      onSilence.current();
    }
  }, [phase, state.isRecording, state.metering, state.durationMillis, onSilence]);

  const start = useCallback(async () => {
    if (!(await ensureMic())) {
      setPhase('denied');
      return false;
    }
    await recorder.prepareToRecordAsync();
    vad.current = createVad();
    fired.current = false;
    recorder.record();
    setPhase('recording');
    return true;
  }, [recorder]);

  const stop = useCallback(async (): Promise<CaptureResult | null> => {
    if (phase !== 'recording') return null;
    const durationSec = state.durationMillis / 1000;
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false });
    setPhase('stopped');
    return { uri: recorder.uri, durationSec };
  }, [phase, recorder, state.durationMillis]);

  return { kind: 'server', phase, elapsedSec: state.durationMillis / 1000, liveText: '', start, stop };
}

// ─── On-device strategy: stream PCM into whisper.cpp with live partials ────────
const SAMPLE_RATE = 16_000;
const PARTIAL_WINDOW_SEC = 30;

export function useOnDeviceCapture(opts: Options & { prompt?: string } = {}): Capture {
  const { whisper, models } = useServices();
  const [phase, setPhase] = useState<CapturePhase>('idle');
  const [elapsedSec, setElapsed] = useState(0);
  const [liveText, setLiveText] = useState('');
  const pcm = useRef(new PcmBuffer(SAMPLE_RATE));
  const vad = useRef<VadState>(createVad());
  const fired = useRef(false);
  const stabilizer = useRef(new TranscriptStabilizer());
  const decode = useRef<{ inFlight: boolean; lastStart: number | null }>({ inFlight: false, lastStart: null });
  const recording = useRef(false);
  const onSilence = useLatest(opts.onSilence);
  const prompt = useLatest(opts.prompt);

  const onBuffer = useCallback(
    (buf: AudioStreamBuffer) => {
      if (!recording.current) return;
      const frame = new Float32Array(buf.data);
      pcm.current.append(frame);
      const t = pcm.current.durationSec * 1000;
      setElapsed(t / 1000);

      const r = stepVad(vad.current, frameDb(frame), t);
      vad.current = r.state;
      if (r.decision === 'stop' && !fired.current && onSilence.current) {
        fired.current = true;
        onSilence.current();
      }

      // Partial decode for live follow, at most one in flight.
      if (whisper.loaded && shouldDecode(t, decode.current.lastStart, decode.current.inFlight)) {
        decode.current = { inFlight: true, lastStart: t };
        whisper
          .transcribePcm(pcm.current.toArray(PARTIAL_WINDOW_SEC), { prompt: prompt.current })
          .then((tr) => {
            if (!recording.current) return;
            const r = stabilizer.current.push(tr.text);
            setLiveText(`${r.committed} ${r.tentative}`.trim());
          })
          .catch(() => undefined)
          .finally(() => {
            decode.current.inFlight = false;
          });
      }
    },
    [whisper, onSilence, prompt],
  );

  const { stream } = useAudioStream({ sampleRate: SAMPLE_RATE, channels: 1, encoding: 'float32', onBuffer });

  const start = useCallback(async () => {
    try {
      if (!(await ensureMic())) {
        setPhase('denied');
        return false;
      }
      const path = models.path;
      if (!path) throw new Error('model not installed');
      await whisper.load(path);
      pcm.current.clear();
      stabilizer.current.reset();
      vad.current = createVad();
      fired.current = false;
      decode.current = { inFlight: false, lastStart: null };
      setLiveText('');
      setElapsed(0);
      recording.current = true;
      await stream.start();
      await stream.startFileRecordingAsync({ format: 'wav' });
      setPhase('recording');
      return true;
    } catch {
      recording.current = false;
      setPhase('error');
      return false;
    }
  }, [models, whisper, stream]);

  const stop = useCallback(async (): Promise<CaptureResult | null> => {
    if (!recording.current) return null;
    recording.current = false;
    setPhase('processing');
    const file = await stream.stopFileRecordingAsync().catch(() => null);
    stream.stop();
    await setAudioModeAsync({ allowsRecording: false });
    const samples = pcm.current.toArray();
    try {
      // Pitch analysis is left to the server: running YIN over the whole take on
      // the JS thread would cost battery for a melody score we can't compute
      // without the reference track anyway.
      const tr = await whisper.transcribePcm(samples, { words: true, prompt: prompt.current });
      setLiveText(tr.text);
      setPhase('stopped');
      return { uri: file?.uri ?? null, durationSec: samples.length / SAMPLE_RATE, transcript: tr };
    } catch {
      setPhase('error');
      return null;
    }
  }, [stream, whisper, prompt]);

  return { kind: 'on-device', phase, elapsedSec, liveText, start, stop };
}

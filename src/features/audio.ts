import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Reference-recitation player for one ayah URL at a time. */
export function useAyahPlayer(url: string | null, opts: { autoPlay?: boolean } = {}) {
  const player = useAudioPlayer(url ? { uri: url } : null);
  const status = useAudioPlayerStatus(player);
  const pendingAutoPlay = useRef(false);

  // When the source changes and autoplay is requested, start as soon as it loads.
  useEffect(() => {
    pendingAutoPlay.current = !!(url && opts.autoPlay);
  }, [url, opts.autoPlay]);
  useEffect(() => {
    if (status.isLoaded && pendingAutoPlay.current) {
      pendingAutoPlay.current = false;
      player.play();
    }
  }, [status.isLoaded, player]);

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => undefined);
  }, []);

  const play = useCallback(async () => {
    if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration - 0.05)) {
      await player.seekTo(0);
    }
    player.play();
  }, [player, status.didJustFinish, status.currentTime, status.duration]);

  const pause = useCallback(() => player.pause(), [player]);

  return { play, pause, playing: status.playing, durationSec: status.duration || undefined, loaded: status.isLoaded };
}

export type RecorderPhase = 'idle' | 'recording' | 'stopped' | 'denied';

/** Microphone recorder producing a local file URI. */
export function useRecitationRecorder() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const [phase, setPhase] = useState<RecorderPhase>('idle');
  const lastDuration = useRef(0);

  const start = useCallback(async () => {
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setPhase('denied');
      return false;
    }
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    setPhase('recording');
    return true;
  }, [recorder]);

  const stop = useCallback(async (): Promise<{ uri: string | null; durationSec: number }> => {
    lastDuration.current = state.durationMillis / 1000;
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false });
    setPhase('stopped');
    return { uri: recorder.uri, durationSec: lastDuration.current };
  }, [recorder, state.durationMillis]);

  return { start, stop, phase, elapsedSec: state.durationMillis / 1000, isRecording: state.isRecording };
}

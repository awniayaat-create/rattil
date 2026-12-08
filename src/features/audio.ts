import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useRef } from 'react';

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

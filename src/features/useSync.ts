import { useMutation } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useServices } from '../container';
import { useProgress } from '../state/progress';

/** Push pending attempts, then pull anything recorded on other devices. */
export function useSyncNow() {
  const { backend } = useServices();
  return useMutation({
    mutationFn: async () => {
      if (!backend) return { pushed: 0, pulled: 0 };
      await backend.account.ensureSignedIn();
      const st = useProgress.getState();
      const pushed = await backend.sync.push(st.attempts, new Set(st.syncedIds));
      const remote = await backend.sync.pull(st.lastPullAt);
      useProgress.getState().applySync(pushed, remote);
      return { pushed: pushed.length, pulled: remote.length };
    },
  });
}

/** Background sync: on launch, on foreground, and shortly after each new attempt. */
export function useAutoSync() {
  const { backend } = useServices();
  const sync = useSyncNow();
  const attemptCount = useProgress((p) => p.attempts.length);
  const { mutate } = sync;

  useEffect(() => {
    if (!backend) return;
    const t = setTimeout(() => mutate(), 3000);
    return () => clearTimeout(t);
  }, [backend, attemptCount, mutate]);

  useEffect(() => {
    if (!backend) return;
    const sub = AppState.addEventListener('change', (s) => s === 'active' && mutate());
    return () => sub.remove();
  }, [backend, mutate]);
}

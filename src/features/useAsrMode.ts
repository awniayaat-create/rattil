import { useServices } from '../container';
import { useSettings } from '../state/settings';

/** Resolve the effective recognition strategy from settings and model availability. */
export function useAsrMode(): 'on-device' | 'server' {
  const { models } = useServices();
  const pref = useSettings((s) => s.asrMode);
  const installed = models.installed;
  if (pref === 'server') return 'server';
  return installed ? 'on-device' : 'server';
}

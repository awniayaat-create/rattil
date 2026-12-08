import { getSupabase } from './client';
import { AccountService } from './account';
import { SyncService } from './sync';
import { SupabaseSessionTransport } from './together';

export interface Backend {
  account: AccountService;
  sync: SyncService;
  together: SupabaseSessionTransport;
}

export function createBackend(): Backend | null {
  const sb = getSupabase();
  return sb ? { account: new AccountService(sb), sync: new SyncService(sb), together: new SupabaseSessionTransport(sb) } : null;
}

export type { LeaderboardRow } from './sync';
export type { OnlineSession } from './together';

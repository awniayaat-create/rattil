import { getSupabase } from './client';
import { AccountService } from './account';
import { ClassService } from './classes';
import { SyncService } from './sync';
import { SupabaseSessionTransport } from './together';

export interface Backend {
  account: AccountService;
  sync: SyncService;
  together: SupabaseSessionTransport;
  classes: ClassService;
}

export function createBackend(): Backend | null {
  const sb = getSupabase();
  return sb ? { account: new AccountService(sb), sync: new SyncService(sb), together: new SupabaseSessionTransport(sb), classes: new ClassService(sb) } : null;
}

export type { LeaderboardRow } from './sync';
export type { OnlineSession } from './together';

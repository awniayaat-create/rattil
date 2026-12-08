import type { SupabaseClient } from '@supabase/supabase-js';
import { batches, pendingUploads, type AttemptRecord, type Grade, type PracticeMode } from '../../core';

interface AttemptRow {
  id: string;
  ayah_key: string;
  mode: PracticeMode;
  score: number;
  grade: Grade;
  day: string;
  at: string;
}

const toRow = (a: AttemptRecord): AttemptRow => ({ id: a.id, ayah_key: a.ayahKey, mode: a.mode, score: a.score, grade: a.grade, day: a.day, at: new Date(a.at).toISOString() });
const fromRow = (r: AttemptRow): AttemptRecord => ({ id: r.id, ayahKey: r.ayah_key, mode: r.mode, score: r.score, grade: r.grade, day: r.day, at: Date.parse(r.at) });

export interface LeaderboardRow {
  userId: string;
  displayName: string;
  xp: number;
  isMe: boolean;
}

/** Two-way, idempotent attempt sync (upsert by client id) and leaderboard reads. */
export class SyncService {
  constructor(private sb: SupabaseClient) {}

  async push(local: readonly AttemptRecord[], syncedIds: ReadonlySet<string>): Promise<string[]> {
    const done: string[] = [];
    for (const batch of batches(pendingUploads(local, syncedIds))) {
      const { error } = await this.sb.from('attempts').upsert(batch.map(toRow), { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
      done.push(...batch.map((a) => a.id));
    }
    return done;
  }

  async pull(sinceMs = 0): Promise<AttemptRecord[]> {
    const out: AttemptRecord[] = [];
    const page = 1000;
    for (let from = 0; ; from += page) {
      const { data, error } = await this.sb
        .from('attempts')
        .select('id, ayah_key, mode, score, grade, day, at')
        .gt('at', new Date(sinceMs).toISOString())
        .order('at', { ascending: true })
        .range(from, from + page - 1);
      if (error) throw error;
      out.push(...(data as AttemptRow[]).map(fromRow));
      if (!data || data.length < page) break;
    }
    return out;
  }

  async leaderboard(limit = 50): Promise<LeaderboardRow[]> {
    const { data, error } = await this.sb.rpc('weekly_leaderboard', { max_rows: limit });
    if (error) throw error;
    return (data as { user_id: string; display_name: string; xp: number; is_me: boolean }[]).map((r) => ({
      userId: r.user_id,
      displayName: r.display_name,
      xp: Number(r.xp),
      isMe: r.is_me,
    }));
  }
}

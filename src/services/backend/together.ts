import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { EventCursor, sessionCode, type AyahKey, type SessionEvent, type SessionTransport } from '../../core';

export interface OnlineSession {
  id: string;
  code: string;
  hostId: string;
  queue: AyahKey[];
}

interface SessionRow {
  id: string;
  code: string;
  host_id: string;
  queue: string[];
}

const fromRow = (r: SessionRow): OnlineSession => ({ id: r.id, code: r.code, hostId: r.host_id, queue: r.queue as AyahKey[] });

/**
 * Realtime transport for "recite together": every client appends events to
 * session_events and replays the ordered log through the same pure reducer
 * used offline, so all devices converge on the same state.
 */
export class SupabaseSessionTransport implements SessionTransport {
  constructor(private sb: SupabaseClient) {}

  async create(queue: AyahKey[]): Promise<OnlineSession> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const { data, error } = await this.sb.from('together_sessions').insert({ code: sessionCode(), queue }).select().single();
      if (!error && data) {
        const s = fromRow(data as SessionRow);
        const { data: user } = await this.sb.auth.getUser();
        await this.sb.from('session_members').insert({ session_id: s.id, user_id: user.user?.id });
        return s;
      }
      if (error && error.code !== '23505') throw error; // retry only on code collision
    }
    throw new Error('could not allocate a session code');
  }

  async join(code: string): Promise<OnlineSession> {
    const { data, error } = await this.sb.rpc('join_session', { join_code: code.trim().toUpperCase() });
    if (error) throw error;
    return fromRow(data as SessionRow);
  }

  async publish(sessionId: string, event: SessionEvent): Promise<void> {
    const { error } = await this.sb.from('session_events').insert({ session_id: sessionId, event });
    if (error) throw error;
  }

  subscribe(sessionId: string, onEvent: (e: SessionEvent) => void): () => void {
    const cursor = new EventCursor<SessionEvent>();
    const deliver = (rows: { seq: number; event: SessionEvent }[]) => rows.forEach((r) => cursor.accept(r.seq, r.event).forEach(onEvent));

    const channel: RealtimeChannel = this.sb
      .channel(`together:${sessionId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'session_events', filter: `session_id=eq.${sessionId}` }, (payload) =>
        deliver([payload.new as { seq: number; event: SessionEvent }]),
      )
      .subscribe((status) => {
        // Backfill after (re)subscribing so late joiners and reconnects catch up.
        if (status === 'SUBSCRIBED') {
          void this.sb
            .from('session_events')
            .select('seq, event')
            .eq('session_id', sessionId)
            .gt('seq', cursor.position)
            .order('seq')
            .then(({ data }) => data && deliver(data as { seq: number; event: SessionEvent }[]));
        }
      });
    return () => {
      void this.sb.removeChannel(channel);
    };
  }
}

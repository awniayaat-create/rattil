/**
 * "Recite together" — a turn-based group session (family halaqa, friends).
 * Modelled as a pure reducer so the same logic drives the local
 * pass-the-phone mode and, later, a networked mode where events are relayed by
 * a realtime transport (see SessionTransport).
 */
import type { AyahKey } from '../quran';

export interface Participant {
  id: string;
  name: string;
}

export interface Turn {
  participantId: string;
  ayahKey: AyahKey;
  score?: number;
}

export interface TogetherSession {
  id: string;
  participants: Participant[];
  queue: AyahKey[]; // ayahs in recitation order
  cursor: number; // index into queue
  turns: Turn[];
  status: 'lobby' | 'active' | 'finished';
}

export type SessionEvent =
  | { type: 'join'; participant: Participant }
  | { type: 'leave'; participantId: string }
  | { type: 'setQueue'; queue: AyahKey[] }
  | { type: 'start' }
  | { type: 'submit'; score: number }
  | { type: 'skip' };

export function createSession(id: string, queue: AyahKey[]): TogetherSession {
  return { id, participants: [], queue, cursor: 0, turns: [], status: 'lobby' };
}

/** Whose turn is it? Participants rotate one ayah each. */
export function currentTurn(s: TogetherSession): Turn | null {
  if (s.status !== 'active' || !s.participants.length || s.cursor >= s.queue.length) return null;
  const p = s.participants[s.cursor % s.participants.length]!;
  return { participantId: p.id, ayahKey: s.queue[s.cursor]! };
}

export function reduceSession(s: TogetherSession, e: SessionEvent): TogetherSession {
  switch (e.type) {
    case 'join':
      if (s.status === 'finished' || s.participants.some((p) => p.id === e.participant.id)) return s;
      return { ...s, participants: [...s.participants, e.participant] };
    case 'leave':
      return { ...s, participants: s.participants.filter((p) => p.id !== e.participantId) };
    case 'setQueue':
      return s.status === 'lobby' ? { ...s, queue: e.queue, cursor: 0 } : s;
    case 'start':
      if (s.status !== 'lobby' || !s.participants.length || !s.queue.length) return s;
      return { ...s, status: 'active' };
    case 'submit':
    case 'skip': {
      const turn = currentTurn(s);
      if (!turn) return s;
      const done: Turn = e.type === 'submit' ? { ...turn, score: e.score } : turn;
      const cursor = s.cursor + 1;
      return { ...s, turns: [...s.turns, done], cursor, status: cursor >= s.queue.length ? 'finished' : 'active' };
    }
  }
}

export function leaderboard(s: TogetherSession): { participant: Participant; total: number; turns: number }[] {
  return s.participants
    .map((participant) => {
      const mine = s.turns.filter((t) => t.participantId === participant.id && t.score !== undefined);
      return { participant, total: mine.reduce((a, t) => a + (t.score ?? 0), 0), turns: mine.length };
    })
    .sort((a, b) => b.total - a.total);
}

/** Transport seam for an online mode (e.g. Supabase Realtime, Firebase, WebSocket). */
export interface SessionTransport {
  publish(sessionId: string, event: SessionEvent): Promise<void>;
  subscribe(sessionId: string, onEvent: (e: SessionEvent) => void): () => void;
}

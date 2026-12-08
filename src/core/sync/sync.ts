import type { AttemptRecord } from '../progress';

/** Union of local and remote attempts, de-duplicated by id, oldest first. */
export function mergeAttempts(local: readonly AttemptRecord[], remote: readonly AttemptRecord[]): AttemptRecord[] {
  const byId = new Map<string, AttemptRecord>();
  for (const a of remote) byId.set(a.id, a);
  for (const a of local) byId.set(a.id, a);
  return [...byId.values()].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}

/** Local attempts not yet confirmed by the server. */
export function pendingUploads(local: readonly AttemptRecord[], syncedIds: ReadonlySet<string>): AttemptRecord[] {
  return local.filter((a) => !syncedIds.has(a.id));
}

/** Upload in bounded batches so one bad network moment doesn't lose everything. */
export function batches<T>(items: readonly T[], size = 200): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

/** Human-friendly 6-character session code (matches the DB check constraint). */
export function sessionCode(rng: () => number = Math.random): string {
  let s = '';
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[Math.floor(rng() * CODE_ALPHABET.length)];
  return s;
}

export function isSessionCode(s: string): boolean {
  return /^[A-HJ-NP-Z2-9]{6}$/.test(s.trim().toUpperCase());
}

/** Apply ordered server events exactly once (realtime can deliver duplicates or gaps). */
export class EventCursor<E> {
  private last = 0;
  private pending = new Map<number, E>();

  /** Feed an event with its server sequence; returns the events now safe to apply, in order. */
  accept(seq: number, event: E, contiguous = false): E[] {
    if (seq <= this.last) return [];
    if (!contiguous) {
      // Sequences come from a global identity column, so gaps are normal; order is what matters.
      this.pending.set(seq, event);
      const ready = [...this.pending.entries()].filter(([s]) => s > this.last).sort((a, b) => a[0] - b[0]);
      this.pending.clear();
      if (ready.length) this.last = ready[ready.length - 1]![0];
      return ready.map(([, e]) => e);
    }
    this.pending.set(seq, event);
    const out: E[] = [];
    while (this.pending.has(this.last + 1)) {
      out.push(this.pending.get(this.last + 1)!);
      this.pending.delete(this.last + 1);
      this.last++;
    }
    return out;
  }

  get position(): number {
    return this.last;
  }
}

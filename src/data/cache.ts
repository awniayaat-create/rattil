/** Minimal async key-value abstraction so repositories are storage-agnostic and testable. */
export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export class MemoryStore implements KeyValueStore {
  private map = new Map<string, string>();
  async get(k: string) {
    return this.map.get(k) ?? null;
  }
  async set(k: string, v: string) {
    this.map.set(k, v);
  }
  async remove(k: string) {
    this.map.delete(k);
  }
}

interface Envelope<T> {
  v: number;
  at: number;
  data: T;
}

/**
 * Versioned read-through cache. Quran text is immutable, so entries never
 * expire by default; bump `version` to invalidate after a schema change.
 */
export class JsonCache {
  constructor(
    private store: KeyValueStore,
    private version = 1,
    private ttlMs = Number.POSITIVE_INFINITY,
  ) {}

  async getOrLoad<T>(key: string, load: () => Promise<T>): Promise<T> {
    const raw = await this.store.get(key).catch(() => null);
    if (raw) {
      try {
        const env = JSON.parse(raw) as Envelope<T>;
        if (env.v === this.version && Date.now() - env.at < this.ttlMs) return env.data;
      } catch {
        // corrupt entry — fall through and reload
      }
    }
    const data = await load();
    const env: Envelope<T> = { v: this.version, at: Date.now(), data };
    await this.store.set(key, JSON.stringify(env)).catch(() => undefined);
    return data;
  }
}

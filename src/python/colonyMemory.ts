/**
 * Screeps-inspired shared Colony Memory & per-bot Memory store.
 * Persists JSON-serializable state across bot ticks and restarts, allowing
 * multiple autonomous bots to coordinate (e.g. claiming ores, sharing enemy alerts).
 */

type MemoryListener = (snapshot: Record<string, unknown>) => void;

class ColonyMemoryStore {
  private data: Record<string, unknown> = { bots: {} };
  private listeners = new Set<MemoryListener>();

  public getAll(): Record<string, unknown> {
    return JSON.parse(JSON.stringify(this.data)) as Record<string, unknown>;
  }

  public get(key: string): unknown {
    const val = this.data[key];
    return val === undefined ? null : JSON.parse(JSON.stringify(val));
  }

  public set(key: string, value: unknown): void {
    this.data[key] = value === undefined ? null : JSON.parse(JSON.stringify(value));
    this.emit();
  }

  public delete(key: string): void {
    if (key in this.data) {
      delete this.data[key];
      this.emit();
    }
  }

  public getBotMemory(botId: string): Record<string, unknown> {
    const bots = (this.data.bots ?? {}) as Record<string, Record<string, unknown>>;
    const existing = bots[botId] ?? {};
    return JSON.parse(JSON.stringify(existing)) as Record<string, unknown>;
  }

  public setBotMemoryKey(botId: string, key: string, value: unknown): void {
    if (!this.data.bots || typeof this.data.bots !== 'object') {
      this.data.bots = {};
    }
    const bots = this.data.bots as Record<string, Record<string, unknown>>;
    if (!bots[botId] || typeof bots[botId] !== 'object') {
      bots[botId] = {};
    }
    bots[botId][key] = value === undefined ? null : JSON.parse(JSON.stringify(value));
    this.emit();
  }

  public deleteBotMemoryKey(botId: string, key: string): void {
    const bots = this.data.bots as Record<string, Record<string, unknown>> | undefined;
    if (bots?.[botId] && key in bots[botId]) {
      delete bots[botId][key];
      this.emit();
    }
  }

  public clear(): void {
    this.data = { bots: {} };
    this.emit();
  }

  public subscribe(listener: MemoryListener): () => void {
    this.listeners.add(listener);
    listener(this.getAll());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getAll();
    for (const cb of this.listeners) {
      cb(snap);
    }
  }
}

export const colonyMemory = new ColonyMemoryStore();

/**
 * Screeps RoomVisual-inspired 3D tactical overlay store.
 * Allows Python scripts to draw glowing lines and circles on the planet surface
 * for live AI debugging (patrol zones, target locks, claimed veins).
 */

export interface VisualLine {
  kind: 'line';
  id: string;
  botId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  expiresAt: number;
}

export interface VisualCircle {
  kind: 'circle';
  id: string;
  botId: string;
  x: number;
  y: number;
  radius: number;
  color: string;
  expiresAt: number;
}

export type VisualShape = VisualLine | VisualCircle;

class VisualOverlayStore {
  private shapes: VisualShape[] = [];
  private nextId = 1;

  public addLine(
    botId: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color = '#22d3ee',
    ttlSeconds = 4
  ): void {
    const now = performance.now();
    this.shapes.push({
      kind: 'line',
      id: `vl-${this.nextId++}`,
      botId,
      x1,
      y1,
      x2,
      y2,
      color,
      expiresAt: now + Math.max(0.2, Math.min(60, ttlSeconds)) * 1000,
    });
    this.prune(now);
  }

  public addCircle(
    botId: string,
    x: number,
    y: number,
    radius = 1.8,
    color = '#10b981',
    ttlSeconds = 4
  ): void {
    const now = performance.now();
    this.shapes.push({
      kind: 'circle',
      id: `vc-${this.nextId++}`,
      botId,
      x,
      y,
      radius: Math.max(0.3, Math.min(25, radius)),
      color,
      expiresAt: now + Math.max(0.2, Math.min(60, ttlSeconds)) * 1000,
    });
    this.prune(now);
  }

  public clearBot(botId: string): void {
    this.shapes = this.shapes.filter((s) => s.botId !== botId);
  }

  public clearAll(): void {
    this.shapes = [];
  }

  public getActive(): VisualShape[] {
    const now = performance.now();
    this.prune(now);
    return this.shapes;
  }

  private prune(now: number): void {
    if (this.shapes.length > 160) {
      this.shapes = this.shapes.slice(-160);
    }
    this.shapes = this.shapes.filter((s) => s.expiresAt > now);
  }
}

export const visualStore = new VisualOverlayStore();

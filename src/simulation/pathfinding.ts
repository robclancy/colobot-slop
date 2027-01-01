import type { EntityState, Vec2 } from '../types/game';

interface HeapNode {
  idx: number;
  f: number;
}

class MinHeap {
  private data: HeapNode[] = [];

  get size(): number {
    return this.data.length;
  }

  push(node: HeapNode): void {
    this.data.push(node);
    this.bubbleUp(this.data.length - 1);
  }

  pop(): HeapNode | undefined {
    if (this.data.length === 0) return undefined;
    const top = this.data[0];
    const last = this.data.pop()!;
    if (this.data.length > 0) {
      this.data[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  private bubbleUp(i: number): void {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.data[i].f >= this.data[parent].f) break;
      const tmp = this.data[i];
      this.data[i] = this.data[parent];
      this.data[parent] = tmp;
      i = parent;
    }
  }

  private sinkDown(i: number): void {
    const n = this.data.length;
    while (true) {
      let smallest = i;
      const left = (i << 1) + 1;
      const right = left + 1;
      if (left < n && this.data[left].f < this.data[smallest].f) smallest = left;
      if (right < n && this.data[right].f < this.data[smallest].f) smallest = right;
      if (smallest === i) break;
      const tmp = this.data[i];
      this.data[i] = this.data[smallest];
      this.data[smallest] = tmp;
      i = smallest;
    }
  }
}

const SQRT2 = Math.SQRT2;
const DIRS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, 1, SQRT2],
  [-1, -1, SQRT2],
];

function octileHeuristic(ax: number, ay: number, bx: number, by: number): number {
  const dx = Math.abs(ax - bx);
  const dy = Math.abs(ay - by);
  return dx + dy + (SQRT2 - 2) * Math.min(dx, dy);
}

/**
 * Checks whether the straight grid segment between (x0, y0) and (x1, y1)
 * is completely free of blocked cells (using supercover-style stepping).
 */
function hasLineOfSight(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  blocked: Uint8Array,
  gridSize: number
): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy)) * 2;
  if (steps === 0) return true;

  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    const gx = Math.round(x0 + dx * t);
    const gy = Math.round(y0 + dy * t);
    if (gx < 0 || gy < 0 || gx >= gridSize || gy >= gridSize) return false;
    if (blocked[gy * gridSize + gx]) return false;
  }
  return true;
}

/**
 * Grid-based A* pathfinder on the ground plane (-worldSize/2 .. worldSize/2, cell size 1.0).
 * Routes ground bots around Rocks, Craters, and Buildings while ignoring the start cell
 * and target cell / target entity radius so bots can cleanly approach buildings.
 * Returns smoothed world-space waypoints ending at (goalX, goalY).
 */
export function findPath(
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  worldSize: number,
  entities: readonly EntityState[],
  botRadius = 1.0,
  ignoreEntityId?: string
): Vec2[] {
  const half = Math.floor(worldSize / 2);
  const gridSize = half * 2 + 1;

  const clampGrid = (v: number): number => Math.max(0, Math.min(gridSize - 1, v));
  const worldToGridX = (wx: number): number => clampGrid(Math.round(wx + half));
  const worldToGridY = (wy: number): number => clampGrid(Math.round(wy + half));
  const gridToWorld = (gx: number, gy: number): Vec2 => ({
    x: gx - half,
    y: gy - half,
  });

  const startGx = worldToGridX(startX);
  const startGy = worldToGridY(startY);
  const goalGx = worldToGridX(goalX);
  const goalGy = worldToGridY(goalY);

  if (startGx === goalGx && startGy === goalGy) {
    return [{ x: goalX, y: goalY }];
  }

  const blocked = new Uint8Array(gridSize * gridSize);
  const margin = botRadius * 0.6;

  for (const entity of entities) {
    if (entity.category !== 'obstacle' && entity.category !== 'building') {
      continue;
    }
    if (ignoreEntityId && entity.id === ignoreEntityId) {
      continue;
    }
    // Also skip if the goal coordinate itself lies inside this building's footprint
    if (
      entity.category === 'building' &&
      Math.hypot(goalX - entity.x, goalY - entity.y) <= entity.radius + 0.6
    ) {
      continue;
    }

    const r = entity.radius + margin;
    const rSq = r * r;
    const minGx = clampGrid(Math.floor(entity.x - r + half));
    const maxGx = clampGrid(Math.ceil(entity.x + r + half));
    const minGy = clampGrid(Math.floor(entity.y - r + half));
    const maxGy = clampGrid(Math.ceil(entity.y + r + half));

    for (let gy = minGy; gy <= maxGy; gy++) {
      const wy = gy - half;
      const dy = wy - entity.y;
      const dySq = dy * dy;
      const rowOffset = gy * gridSize;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const wx = gx - half;
        const dx = wx - entity.x;
        if (dx * dx + dySq <= rSq) {
          blocked[rowOffset + gx] = 1;
        }
      }
    }
  }

  // Always allow leaving the start cell and entering the goal cell
  blocked[startGy * gridSize + startGx] = 0;
  blocked[goalGy * gridSize + goalGx] = 0;

  // Fast path: direct line of sight with no obstacles in between
  if (hasLineOfSight(startGx, startGy, goalGx, goalGy, blocked, gridSize)) {
    return [{ x: goalX, y: goalY }];
  }

  const rawGridPath = runAStar(startGx, startGy, goalGx, goalGy, blocked, gridSize, false)
    ?? runAStar(startGx, startGy, goalGx, goalGy, blocked, gridSize, true);

  if (!rawGridPath || rawGridPath.length === 0) {
    return [{ x: goalX, y: goalY }];
  }

  // Smooth/simplify the grid path using greedy line-of-sight string-pulling
  const smoothed: Array<[number, number]> = [rawGridPath[0]];
  let anchor = 0;

  while (anchor < rawGridPath.length - 1) {
    let furthest = anchor + 1;
    for (let probe = rawGridPath.length - 1; probe > anchor + 1; probe--) {
      if (
        hasLineOfSight(
          rawGridPath[anchor][0],
          rawGridPath[anchor][1],
          rawGridPath[probe][0],
          rawGridPath[probe][1],
          blocked,
          gridSize
        )
      ) {
        furthest = probe;
        break;
      }
    }
    smoothed.push(rawGridPath[furthest]);
    anchor = furthest;
  }

  // Convert to world coordinates, skipping the start cell and replacing the end with exact (goalX, goalY)
  const waypoints: Vec2[] = [];
  for (let i = 1; i < smoothed.length - 1; i++) {
    waypoints.push(gridToWorld(smoothed[i][0], smoothed[i][1]));
  }
  waypoints.push({ x: goalX, y: goalY });

  return waypoints;
}

function runAStar(
  startGx: number,
  startGy: number,
  goalGx: number,
  goalGy: number,
  blocked: Uint8Array,
  gridSize: number,
  allowBlockedFallback: boolean
): Array<[number, number]> | null {
  const total = gridSize * gridSize;
  const startIdx = startGy * gridSize + startGx;
  const goalIdx = goalGy * gridSize + goalGx;

  const gScore = new Float32Array(total);
  gScore.fill(Infinity);
  const cameFrom = new Int32Array(total);
  cameFrom.fill(-1);
  const closed = new Uint8Array(total);

  const open = new MinHeap();
  gScore[startIdx] = 0;
  open.push({ idx: startIdx, f: octileHeuristic(startGx, startGy, goalGx, goalGy) });

  while (open.size > 0) {
    const current = open.pop()!;
    const cIdx = current.idx;

    if (cIdx === goalIdx) {
      const path: Array<[number, number]> = [];
      let trace = cIdx;
      while (trace !== -1) {
        const tx = trace % gridSize;
        const ty = Math.floor(trace / gridSize);
        path.push([tx, ty]);
        trace = cameFrom[trace];
      }
      path.reverse();
      return path;
    }

    if (closed[cIdx]) continue;
    closed[cIdx] = 1;

    const cx = cIdx % gridSize;
    const cy = Math.floor(cIdx / gridSize);
    const cg = gScore[cIdx];

    for (let d = 0; d < DIRS.length; d++) {
      const dx = DIRS[d][0];
      const dy = DIRS[d][1];
      const stepCost = DIRS[d][2];
      const nx = cx + dx;
      const ny = cy + dy;

      if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) continue;

      const nIdx = ny * gridSize + nx;
      if (closed[nIdx]) continue;

      const isBlocked = blocked[nIdx] === 1;
      if (isBlocked && !allowBlockedFallback) continue;

      // Prevent diagonal corner-cutting around obstacles
      if (dx !== 0 && dy !== 0 && !allowBlockedFallback) {
        const adj1 = cy * gridSize + nx;
        const adj2 = ny * gridSize + cx;
        if (blocked[adj1] === 1 || blocked[adj2] === 1) {
          continue;
        }
      }

      const penalty = isBlocked ? 25 : 1;
      const tentativeG = cg + stepCost * penalty;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = cIdx;
        gScore[nIdx] = tentativeG;
        const f = tentativeG + octileHeuristic(nx, ny, goalGx, goalGy);
        open.push({ idx: nIdx, f });
      }
    }
  }

  return null;
}

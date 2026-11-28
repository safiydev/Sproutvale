// Fast bounded A* grid pathfinder for autonomous NPC schedules

interface Node {
  x: number;
  y: number;
  g: number;
  f: number;
  parent: Node | null;
}

const DIRS = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
];

export function findPath(
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  width: number,
  height: number,
  isWalkable: (x: number, y: number) => boolean,
  maxIterations = 900
): Array<{ x: number; y: number }> {
  const sx = Math.round(startX);
  const sy = Math.round(startY);
  let gx = Math.max(1, Math.min(width - 2, Math.round(goalX)));
  let gy = Math.max(1, Math.min(height - 2, Math.round(goalY)));

  if (sx === gx && sy === gy) return [];

  // If goal tile is blocked (e.g., an interactable object), pick nearest walkable neighbor
  if (!isWalkable(gx, gy)) {
    let found = false;
    for (let r = 1; r <= 3 && !found; r++) {
      for (let dy = -r; dy <= r && !found; dy++) {
        for (let dx = -r; dx <= r && !found; dx++) {
          const nx = gx + dx;
          const ny = gy + dy;
          if (nx >= 1 && ny >= 1 && nx < width - 1 && ny < height - 1 && isWalkable(nx, ny)) {
            gx = nx;
            gy = ny;
            found = true;
          }
        }
      }
    }
    if (!found) return [];
  }

  const key = (x: number, y: number) => y * width + x;
  const open: Node[] = [];
  const gScore = new Map<number, number>();
  const closed = new Set<number>();

  const h = (x: number, y: number) => Math.abs(x - gx) + Math.abs(y - gy);
  const startNode: Node = { x: sx, y: sy, g: 0, f: h(sx, sy), parent: null };
  open.push(startNode);
  gScore.set(key(sx, sy), 0);

  let bestNode = startNode;
  let bestH = h(sx, sy);
  let iterations = 0;

  while (open.length > 0 && iterations < maxIterations) {
    iterations++;
    // Find lowest f
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const current = open.splice(bestIdx, 1)[0];
    const cKey = key(current.x, current.y);
    if (closed.has(cKey)) continue;
    closed.add(cKey);

    const ch = h(current.x, current.y);
    if (ch < bestH) {
      bestH = ch;
      bestNode = current;
    }

    if (current.x === gx && current.y === gy) {
      return reconstructPath(current);
    }

    for (const { dx, dy } of DIRS) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const nKey = key(nx, ny);
      if (closed.has(nKey)) continue;
      if (!(nx === gx && ny === gy) && !isWalkable(nx, ny)) continue;

      const tentativeG = current.g + 1;
      const prevG = gScore.get(nKey);
      if (prevG === undefined || tentativeG < prevG) {
        gScore.set(nKey, tentativeG);
        open.push({
          x: nx,
          y: ny,
          g: tentativeG,
          f: tentativeG + h(nx, ny),
          parent: current,
        });
      }
    }
  }

  return reconstructPath(bestNode);
}

function reconstructPath(node: Node): Array<{ x: number; y: number }> {
  const result: Array<{ x: number; y: number }> = [];
  let cur: Node | null = node;
  while (cur && cur.parent) {
    result.push({ x: cur.x, y: cur.y });
    cur = cur.parent;
  }
  result.reverse();
  return result;
}

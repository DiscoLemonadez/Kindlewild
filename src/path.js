// Finds a walking route around trees, rocks and camp.
const COARSE = 0.5;

// fine: a second look with small steps, for getting out of a tight place such as the gap between a hut, its fire and a tree.
export function findPath(g, to, reach, fine = false) {
  const CELL = fine ? 0.2 : COARSE;
  const from = g.p, dist = Math.hypot(to.x - from.x, to.z - from.z);
  // Long trips are planned one stretch at a time.
  const far = dist > 38, k = far ? 34 / dist : 1;
  const goal = { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k };
  const mid = { x: (from.x + goal.x) / 2, z: (from.z + goal.z) / 2 };
  const obs = g.obstacles(mid.x, mid.z, Math.hypot(goal.x - from.x, goal.z - from.z) / 2 + 7);
  const clear = (ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    for (const o of obs) {
      if (Math.hypot(o.x - bx, o.z - bz) < o.r && Math.hypot(o.x - goal.x, o.z - goal.z) < reach + 0.2) continue;
      const t = Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.z - az) * dz) / l2));
      if (Math.hypot(ax + dx * t - o.x, az + dz * t - o.z) < o.r + 0.02 && Math.hypot(ax - o.x, az - o.z) > o.r) return false;
    }
    return true;
  };
  const end = far ? [goal] : [];
  if (clear(from.x, from.z, goal.x, goal.z)) return end;

  const key = (i, j) => i * 4096 + j, ox = from.x - 1000 * CELL, oz = from.z - 1000 * CELL;
  const blocked = new Map();
  const isBlocked = (i, j) => {
    const n = key(i, j);
    let b = blocked.get(n);
    if (b === undefined) {
      const x = ox + i * CELL, z = oz + j * CELL;
      b = obs.some(o => Math.hypot(o.x - x, o.z - z) < o.r + (fine ? 0.02 : 0.08));
      blocked.set(n, b);
    }
    return b;
  };
  const gi = (goal.x - ox) / CELL, gj = (goal.z - oz) / CELL, want = Math.max(0.8, (far ? 1.5 : reach * 0.85) / CELL);
  const h = (i, j) => Math.hypot(i - gi, j - gj);
  const open = [{ i: 1000, j: 1000, c: 0, f: h(1000, 1000), p: null }], best = new Map([[key(1000, 1000), 0]]);
  let found = null, closest = open[0], n = 0;
  while (open.length && n++ < 5000) {
    let m = 0;
    for (let q = 1; q < open.length; q++) if (open[q].f < open[m].f) m = q;
    const cur = open[m]; open[m] = open[open.length - 1]; open.pop();
    if (cur.c > best.get(key(cur.i, cur.j))) continue;
    const d = h(cur.i, cur.j);
    if (d < h(closest.i, closest.j)) closest = cur;
    if (d <= want) { found = cur; break; }
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if (!a && !b) continue;
      const i = cur.i + a, j = cur.j + b;
      if (isBlocked(i, j) || (a && b && (isBlocked(cur.i + a, cur.j) || isBlocked(cur.i, cur.j + b)))) continue;
      const c = cur.c + (a && b ? 1.414 : 1), kk = key(i, j);
      if (c >= (best.get(kk) ?? 1e9)) continue;
      best.set(kk, c);
      open.push({ i, j, c, f: c + h(i, j) * 1.05, p: cur });
    }
  }
  if (!found && !fine && !open.length && n < 800) return findPath(g, to, reach, true);
  const pts = [];
  for (let q = found || closest; q && q.p; q = q.p) pts.unshift({ x: ox + q.i * CELL, z: oz + q.j * CELL });
  // Pull the path tight, dropping points that can be walked straight past.
  const out = [];
  let ax = from.x, az = from.z;
  for (let i = 0; i < pts.length; i++) {
    const nx = pts[i + 1];
    if (nx && clear(ax, az, nx.x, nx.z)) continue;
    out.push(pts[i]); ax = pts[i].x; az = pts[i].z;
  }
  return out;
}

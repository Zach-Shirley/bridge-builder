// A bridge on paper: a list of pieces [material, x1, y1, x2, y2]. Rules for adding, joining, mirroring and pricing them.
import { MAT } from './materials.js';
import { cuts } from './sim.js';
export const len = p => Math.hypot(p[3] - p[1], p[4] - p[2]);
export const cost = parts => Math.round(parts.reduce((n, p) => n + MAT[p[0]].cost * len(p), 0) / 5) * 5;
const same = (p, q) => (p[1] === q[1] && p[2] === q[2] && p[3] === q[3] && p[4] === q[4]) || (p[1] === q[3] && p[2] === q[4] && p[3] === q[1] && p[4] === q[2]);
export const joints = (level, parts) => { const m = new Map(); for (const [x, y] of level.anchors) m.set(x + ',' + y, [x, y, true]); for (const p of parts) for (const k of [1, 3]) { const q = p[k] + ',' + p[k + 1]; if (!m.has(q)) m.set(q, [p[k], p[k + 1], false]); } return [...m.values()]; };
// Can a joint go here? Not inside rock, not under water, not where the ship sails.
export function open(level, x, y) {
  if (level.anchors.some(a => a[0] === x && a[1] === y)) return true; const H = level.rise || 0, S = level.start || 0;
  if (y < -level.deep || y > (level.high || 14) || x < -14 || x > level.gap + 14) return false; if (x <= 0 && y <= S) return false; if (x >= level.gap && y <= H) return false; return !(level.pier && Math.abs(x - level.pier[0]) < 0.9 && y < level.pier[1]);
}
const rock = (level, p) => { for (let i = 1; i < 12; i++) { const x = p[1] + (p[3] - p[1]) * i / 12, y = p[2] + (p[4] - p[2]) * i / 12; if ((x < -0.01 && y < (level.start || 0) - 0.01) || (x > level.gap + 0.01 && y < (level.rise || 0) - 0.01)) return true; } return false; };
export function allowed(level, p) { return !rock(level, p) && !(level.ship && cuts(p[1], p[2], p[3], p[4], level.ship[0], level.ship[1], level.ship[2])); }
// Draw one stroke. Long strokes become several pieces; strokes that cross existing joints join them. Returns the new pieces.
export function stroke(level, parts, k, x1, y1, x2, y2, grid = 1) {
  if (x1 === x2 && y1 === y2) return []; const cuts = [[x1, y1, 0], [x2, y2, 1]], L = Math.hypot(x2 - x1, y2 - y1), max = MAT[k].max;
  if (k !== 'cable') for (const [x, y] of joints(level, parts)) { const u = ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / (L * L); if (u > 1e-6 && u < 1 - 1e-6 && Math.abs((x - x1) * (y2 - y1) - (y - y1) * (x2 - x1)) / L < 1e-6) cuts.push([x, y, u]); }
  cuts.sort((a, b) => a[2] - b[2]); const out = [];
  for (let i = 1; i < cuts.length; i++) { const [ax, ay] = cuts[i - 1], [bx, by] = cuts[i], l = Math.hypot(bx - ax, by - ay); let n = Math.ceil(l / max - 1e-9), ok = false;
    for (let t = 0; t < 12 && !ok; t++, n++) { ok = true; for (let j = 1; j < n; j++) { const X = (ax + (bx - ax) * j / n) / grid, Y = (ay + (by - ay) * j / n) / grid; if (Math.abs(X - Math.round(X)) > 1e-6 || Math.abs(Y - Math.round(Y)) > 1e-6) ok = false; } if (ok) break; }
    if (!ok) return null; for (let j = 0; j < n; j++) out.push([k, ax + (bx - ax) * j / n, ay + (by - ay) * j / n, ax + (bx - ax) * (j + 1) / n, ay + (by - ay) * (j + 1) / n].map((v, q) => (q ? Math.round(v * 1000) / 1000 : v))); }
  if (out.some(p => !allowed(level, p) || !open(level, p[1], p[2]) || !open(level, p[3], p[4]))) return null; return out;
}
// New pieces replace any old piece in the same place
export const add = (parts, more) => [...parts.filter(p => !more.some(q => same(p, q))), ...more];
export const flip = (level, p) => [p[0], level.gap - p[1], p[2], level.gap - p[3], p[4]];
export function stars(level, price, clean = true) { return !clean || price > level.two ? 1 : price > level.three ? 2 : 3; }

// Joints that nothing holds in place: every piece meeting there lies along one line
export function loose(level, parts) {
  const at = new Map(); for (const p of parts) for (const [x, y, X, Y] of [[p[1], p[2], p[3], p[4]], [p[3], p[4], p[1], p[2]]]) { const k = x + ',' + y, o = at.get(k) || { x, y, d: [] }; o.d.push([X - x, Y - y]); at.set(k, o); }
  const fixed = new Set(joints(level, []).map(j => j[0] + ',' + j[1])); return [...at].filter(([k, o]) => !fixed.has(k) && o.d.every(v => Math.abs(v[0] * o.d[0][1] - v[1] * o.d[0][0]) < 1e-6)).map(([, o]) => [o.x, o.y]);
}

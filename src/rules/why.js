// Why a bridge folded. A piece that snaps is often only the last thing to happen: first a joint swung, because nothing stopped it.
// A joint is free if it can start to move without any piece getting longer or shorter. That depends on the shape alone, not on the load.
import { joints } from './design.js';
const NEAR = 0.3; // metres a free joint must have moved before it gets the blame; ordinary stretch stays below this

// How free each joint is, 0 (held) to 1. Joints come in the same order as in the simulation.
export function freedom(level, parts) {
  const J = joints(level, parts), id = new Map(J.map((j, i) => [j[0] + ',' + j[1], i])), held = [], links = J.map(() => []);
  for (const [k, x, y, X, Y] of parts) {
    const a = id.get(x + ',' + y), b = id.get(X + ',' + Y), L = Math.hypot(X - x, Y - y), ux = (X - x) / L, uy = (Y - y) / L, r = new Float64Array(J.length * 2); links[a].push([b, ux, uy, k]); links[b].push([a, -ux, -uy, k]);
    if (!J[a][2]) { r[a * 2] = -ux; r[a * 2 + 1] = -uy; } if (!J[b][2]) { r[b * 2] = ux; r[b * 2 + 1] = uy; }
    // keep only what this piece adds to the pieces before it (twice, to stay accurate)
    for (let n = 0; n < 2; n++) for (const q of held) { let d = 0; for (let i = 0; i < r.length; i++) d += q[i] * r[i]; for (let i = 0; i < r.length; i++) r[i] -= d * q[i]; }
    const s = Math.hypot(...r); if (s > 1e-6) held.push(r.map(v => v / s));
  }
  return { J, links, free: J.map((j, i) => (j[2] ? 0 : Math.max(0, 1 - held.reduce((n, q) => n + q[i * 2] ** 2 + q[i * 2 + 1] ** 2, 0) / 2))) };
}
// The free joint that moved most, given where the joints were (x, y) when it failed. Null if no free joint is to blame.
export function swung(level, parts, x, y) {
  const { J, links, free } = freedom(level, parts), tied = new Set(), todo = J.flatMap((j, i) => (j[2] ? [i] : [])); while (todo.length) { const i = todo.pop(); if (tied.has(i)) continue; tied.add(i); for (const l of links[i]) todo.push(l[0]); }
  let best = null, far = NEAR; J.forEach(([a, b], i) => { const road = links[i].some(l => l[3] === 'road'); if (free[i] < 1e-6 || !tied.has(i) || (links[i].length < 2 && !road)) return; const d = Math.hypot(x[i] - a, y[i] - b); if (d > far) { far = d; const [, ux, uy] = links[i][0]; best = { x: a, y: b, dx: (x[i] - a) / d, dy: (y[i] - b) / d, kind: links[i].length < 2 ? 'end' : !links[i].every(l => Math.abs(l[1] * uy - l[2] * ux) < 1e-6) ? 'frame' : road ? 'road' : 'beam' }; } }); return best;
}
export const SAY = {
  end: 'The road stops at the marked joint, with nothing holding it. Carry it across, or hold it up.',
  road: 'The road folded at the marked joint, because nothing holds it up. Run a piece to it from above or below.',
  beam: 'The marked joint swung out of line. Two pieces in a straight line hinge where they meet. Brace it from the side.',
  frame: 'The frame folded at the marked joint. Shapes with four sides or more can lean over. Add a diagonal to make triangles.',
};

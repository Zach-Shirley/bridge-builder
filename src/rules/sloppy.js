// A clumsier copy of a bridge: about every third loose joint that carries no road is put down one metre off.
import { allowed, open, len, joints } from './design.js'; import { MAT } from './materials.js';
export function sloppy(level, parts, seed) {
  let r = seed * 7919 + 11; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647, road = new Set(), g = 1; for (const p of parts) if (p[0] === 'road') { road.add(p[1] + ',' + p[2]); road.add(p[3] + ',' + p[4]); }
  let out = parts.map(p => p.slice()), moved = 0;
  for (const [x, y, fixed] of joints(level, parts)) { if (fixed || road.has(x + ',' + y) || rnd() > 0.4) continue; const [dx, dy] = [[g, 0], [-g, 0], [0, g], [0, -g]][Math.floor(rnd() * 4)];
    const next = out.map(p => { const q = p.slice(); for (const k of [1, 3]) if (q[k] === x && q[k + 1] === y) { q[k] += dx; q[k + 1] += dy; } return q; }); if (next.every(p => len(p) > 0.5 && len(p) <= MAT[p[0]].max + 1e-9 && allowed(level, p) && open(level, p[1], p[2]) && open(level, p[3], p[4]))) { out = next; moved++; } }
  return { parts: out, moved };
}

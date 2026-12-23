// The bridge as a structure. Every piece is a stiff spring between two joints; joints have weight and can turn freely.
// Fixed small steps, no randomness and only + - * / and square roots, so the same bridge always behaves the same.
import { MAT, RIDES, pushLimit } from './materials.js';
export const FRAME = 1 / 60, SUB = 32, DT = FRAME / SUB, G = 9.81, SETTLE = 2;
const key = (x, y) => x + ',' + y;

export function createSim(level, parts) {
  const s = { level, t: 0, x: [], y: [], vx: [], vy: [], fx: [], fy: [], m: [], fix: [], float: [], bars: [], rides: [], ev: [], first: null, broken: 0, over: false, win: false, why: '', worst: 0, wind: 0, frames: 0 };
  const at = new Map();
  const node = (x, y, fix, m = 0) => { s.x.push(x); s.y.push(y); s.vx.push(0); s.vy.push(0); s.fx.push(0); s.fy.push(0); s.m.push(m); s.fix.push(fix); s.float.push(0); return s.x.length - 1; };
  s.node = node;
  for (const [x, y] of level.anchors) at.set(key(x, y), node(x, y, true));
  const joint = (x, y) => { const k = key(x, y); if (!at.has(k)) at.set(k, node(x, y, false)); return at.get(k); };
  parts.forEach(([k, x1, y1, x2, y2], id) => addBar(s, k, joint(x1, y1), joint(x2, y2), id));
  s.built = s.x.length;
  for (let i = 0; i < s.x.length; i++) if (s.m[i] < 0.12) s.m[i] = 0.12;
  let back = -6; for (const k of level.traffic) { const r = RIDES[k], prev = s.rides[s.rides.length - 1]; if (r.towed) back += 1.2; addRide(s, k, back - r.front, r.towed ? prev : null, prev); back -= r.front + r.wheels[r.wheels.length - 1] + r.back + (r.towed ? 1.5 : 5); }
  for (const b of s.bars) damp(s, b);
  return s;
}
function addBar(s, k, a, b, id) {
  const M = MAT[k], dx = s.x[b] - s.x[a], dy = s.y[b] - s.y[a], L = Math.sqrt(dx * dx + dy * dy), w = M.mass * L;
  s.m[a] += w / 2; s.m[b] += w / 2; if (k === 'timber') { s.float[a] = s.float[b] = 1; }
  s.bars.push({ k, a, b, L, L0: L, id, K: M.pull / M.give / L, C: 0, pull: M.pull, push: pushLimit(k, L), F: 0, S: 0, load: 0, peak: 0, dead: false, stub: false, road: k === 'road', slack: false });
}
const damp = (s, b) => { const m = s.fix[b.a] ? s.m[b.b] : s.fix[b.b] ? s.m[b.a] : s.m[b.a] * s.m[b.b] / (s.m[b.a] + s.m[b.b]); b.C = 0.22 * Math.sqrt(b.K * m); };

function addRide(s, k, x, tow, ahead) {
  const R = RIDES[k], gy = s.level.start || 0, n = R.wheels.length, w = [], each = R.tonnes * 0.6 / n;
  for (const d of R.wheels) w.push(s.node(x - d, gy + R.r, false, each));
  const L = R.wheels[n - 1], t0 = s.node(x, gy + R.r + R.h * 0.6, false, R.tonnes * 0.2), t1 = s.node(x - L, gy + R.r + R.h * 0.6, false, R.tonnes * 0.2);
  const links = [], link = (a, b, stiff, z) => { const dx = s.x[b] - s.x[a], dy = s.y[b] - s.y[a], K = R.tonnes * stiff; links.push([a, b, Math.sqrt(dx * dx + dy * dy), K, z * Math.sqrt(K * each)]); };
  for (let i = 1; i < n; i++) link(w[i - 1], w[i], 900, 0.5); if (n > 2) link(w[0], w[n - 1], 900, 0.5);
  for (const q of w) { link(q, t0, 420, 0.5); link(q, t1, 420, 0.5); } link(t0, t1, 900, 0.5);
  const ride = { k, R, w, t0, t1, links, tow, ahead, on: new Array(n).fill(false), spin: 0, home: false, lost: false, load: 0 };
  if (tow) { const a = tow.w[tow.w.length - 1], b = w[0]; link(a, b, 500, 0.6); }
  s.rides.push(ride);
}

// Gusts: smooth bumps that come, pause, and come back the other way
function gust(t, power) { if (!power || t < SETTLE) return 0; const p = 5.2, n = Math.floor((t - SETTLE) / p), u = (t - SETTLE) / p - n; if (u > 0.62) return 0; const q = u / 0.62, bump = 4 * q * (1 - q); return power * bump * bump * (n % 2 ? -0.8 : 1); }

function snap(s, b, why) {
  b.dead = true; s.broken++; const mx = (s.x[b.a] + s.x[b.b]) / 2, my = (s.y[b.a] + s.y[b.b]) / 2, e = { e: 'snap', k: b.k, id: b.id, x: mx, y: my, why, force: Math.abs(b.F), limit: why === 'pull' ? b.pull : b.push, long: b.L0, crush: why === 'push' && b.push >= MAT[b.k].push - 1e-6 };
  if (!s.first) s.first = { ...e, t: s.t }; s.ev.push(e);
  // it breaks in the middle and both halves stay hanging from their joints
  const M = MAT[b.k], half = b.L0 / 2, w = Math.max(0.12, M.mass * half / 2);
  for (const j of [b.a, b.b]) { const n = s.node(mx, my, false, w); s.vx[n] = (s.vx[b.a] + s.vx[b.b]) / 2 + (j === b.a ? -0.6 : 0.6); s.vy[n] = (s.vy[b.a] + s.vy[b.b]) / 2 - 0.4; s.float[n] = b.k === 'timber' ? 1 : 0; const L = Math.max(0.3, half * 0.97), c = { ...b, a: j, b: n, L, L0: half, K: Math.min(b.K, 3000), pull: 1e9, push: 1e9, F: 0, S: 0, load: 0, dead: false, stub: true, from: b }; damp(s, c); s.bars.push(c); }
}

export function step(s) {
  if (s.over && s.done) return; const { x, y, vx, vy, fx, fy, m, fix, bars, rides } = s, lv = s.level, W = lv.gap, H = lv.rise || 0, SY = lv.start || 0, bed = -lv.deep - 2.2, sea = -lv.deep;
  for (let q = 0; q < SUB; q++) {
    const t = s.t += DT, g = t < 1 ? G * t : G, n = x.length, thick = t < SETTLE ? 2.2 : 0.06; s.wind = gust(t, lv.storm);
    for (let i = 0; i < n; i++) { fx[i] = -vx[i] * m[i] * (i < s.built ? thick : 0.02); fy[i] = -m[i] * g - vy[i] * m[i] * (i < s.built ? thick : 0.02); if (y[i] < sea && !fix[i]) { fx[i] -= vx[i] * m[i] * 3; fy[i] += m[i] * (s.float[i] ? 1.5 : 0.72) * g - vy[i] * m[i] * 3.5; } }
    for (let i = 0, N = bars.length; i < N; i++) {
      const b = bars[i]; if (b.dead) continue; const a = b.a, c = b.b, dx = x[c] - x[a], dy = y[c] - y[a], d = Math.sqrt(dx * dx + dy * dy) || 1e-6, ux = dx / d, uy = dy / d;
      let F = b.K * (d - b.L); const el = F; if (b.k === 'cable' && !b.stub && F <= 0) { b.F = 0; b.S *= 0.99; b.load = 0; b.slack = true; continue; } b.slack = false; if (b.k === 'cable' && b.stub && F < 0) F = 0;
      F += b.C * ((vx[c] - vx[a]) * ux + (vy[c] - vy[a]) * uy); b.F = el;
      if (s.wind && !b.stub) { const p = s.wind * b.L0 * 0.5, up = b.road ? 1 : 0.12, side = 0.35; fx[a] += p * side; fx[c] += p * side; fy[a] += p * up; fy[c] += p * up; }
      fx[a] += F * ux; fy[a] += F * uy; fx[c] -= F * ux; fy[c] -= F * uy;
      if (!b.stub) { b.S += (el - b.S) * 0.03; const l = b.S > 0 ? b.S / b.pull : b.push ? -b.S / b.push : 0; b.load = l; if (l > b.peak) b.peak = l; if (l > 1) { b.F = b.S; snap(s, b, b.S > 0 ? 'pull' : 'push'); } }
    }
    for (const r of rides) {
      for (const [a, c, L, K, C] of r.links) { const dx = x[c] - x[a], dy = y[c] - y[a], d = Math.sqrt(dx * dx + dy * dy) || 1e-6, ux = dx / d, uy = dy / d, F = K * (d - L) + C * ((vx[c] - vx[a]) * ux + (vy[c] - vy[a]) * uy); fx[a] += F * ux; fy[a] += F * uy; fx[c] -= F * ux; fy[c] -= F * uy; }
      const lead = r.w[0], tail = r.w[r.w.length - 1]; let want = t < SETTLE ? 0 : r.R.speed; if (t > SETTLE && !r.tow && r.ahead && !r.ahead.home) { const o = r.ahead, gap = x[o.w[o.w.length - 1]] - o.R.back - x[lead] - r.R.front; if (gap < 5) want *= Math.max(0, (gap - 1.2) / 3.8); }
      if (x[tail] > W + 34) want = 0;
      for (let wi = 0; wi < r.w.length; wi++) { const i = r.w[wi]; r.on[wi] = false;
        const px = x[i], py = y[i]; ground(s, r, wi, i, -300, SY, 0, SY, want, -1, -1); ground(s, r, wi, i, W, H, W + 300, H, want, -1, -1);
        for (let k = 0; k < bars.length; k++) { const b = bars[k]; if (!b.road || b.dead) continue; const ax = x[b.a], bx = x[b.b], rr = r.R.r + 0.3; if ((px < ax - rr && px < bx - rr) || (px > ax + rr && px > bx + rr)) continue; ground(s, r, wi, i, ax, y[b.a], bx, y[b.b], want, b.a, b.b); }
        if (py < Math.max(SY, H) && !r.on[wi]) wall(s, i, r.R.r, W, SY, H, bed); }
      for (const i of [r.t0, r.t1]) wall(s, i, 0.3, W, SY, H, bed);
    }
    if (s.broken) for (let i = 0; i < n; i++) if (!fix[i] && (i < s.built || i >= s.built + rides.length * 0)) { if (y[i] < SY + 1 || y[i] < H + 1) wall(s, i, 0.05, W, SY, H, bed); }
    const N = x.length; for (let i = 0; i < N; i++) { if (fix[i]) { vx[i] = vy[i] = 0; continue; } const k = DT / m[i], wet = y[i] < sea; vx[i] += (fx[i] || 0) * k; vy[i] += (fy[i] || 0) * k; x[i] += vx[i] * DT; y[i] += vy[i] * DT; if (!wet && y[i] < sea && s.ev.length < 40) s.ev.push({ e: 'splash', x: x[i], y: sea, v: -vy[i], m: m[i] }); if (fx[i] === undefined) fx[i] = fy[i] = 0; }
  }
  s.frames++; judge(s);
}
// A wheel resting on a stretch of road: pushed out, and driven along by its grip
function ground(s, r, wi, i, ax, ay, bx, by, want, na, nb) {
  const { x, y, vx, vy, fx, fy } = s; if (ax > bx) { let q = ax; ax = bx; bx = q; q = ay; ay = by; by = q; q = na; na = nb; nb = q; }
  const dx = bx - ax, dy = by - ay, LL = dx * dx + dy * dy || 1e-6; let u = ((x[i] - ax) * dx + (y[i] - ay) * dy) / LL; u = u < 0 ? 0 : u > 1 ? 1 : u;
  let nx = x[i] - (ax + dx * u), ny = y[i] - (ay + dy * u), d = Math.sqrt(nx * nx + ny * ny); const R = r.R.r; if (d >= R || d < 1e-6) { if (d >= R) return; nx = 0; ny = 1; d = 1e-6; } else { nx /= d; ny /= d; }
  if (ny < -0.1 && na >= 0) return; if (ny < 0.2 && na < 0) return;
  const rx = na < 0 ? 0 : vx[na] * (1 - u) + vx[nb] * u, ry = na < 0 ? 0 : vy[na] * (1 - u) + vy[nb] * u, vn = (vx[i] - rx) * nx + (vy[i] - ry) * ny, mw = s.m[i], K = mw * 6000;
  let N = K * (R - d) - vn * 0.5 * Math.sqrt(K * Math.min(mw, 1)); if (N <= 0) return; r.on[wi] = true;
  const tx = ny, ty = -nx, vt = (vx[i] - rx) * tx + (vy[i] - ry) * ty, grip = 0.9 * N; let T = r.tow && want ? 0 : (want - vt) * mw * 6; if (r.tow && want) T = -vt * mw * 0.02; T = T > grip ? grip : T < -grip ? -grip : T;
  const px = nx * N + tx * T, py = ny * N + ty * T; fx[i] += px; fy[i] += py; if (na >= 0) { fx[na] -= px * (1 - u); fy[na] -= py * (1 - u); fx[nb] -= px * u; fy[nb] -= py * u; }
}
// Rock walls on both sides and the river bed
function wall(s, i, r, W, SY, H, bed) {
  const { x, y, vx, vy, fx, fy, m } = s, K = m[i] * 2500, C = m[i] * 40; let d;
  if (y[i] < bed + r) { fy[i] += (bed + r - y[i]) * K - vy[i] * C; fx[i] -= vx[i] * C * 0.3; }
  if (y[i] < SY - 0.4 && (d = r - x[i]) > 0 && d < 3) { fx[i] += d * K - vx[i] * C; fy[i] -= vy[i] * C * 0.1; } else if (x[i] < 0 && y[i] < SY + r && y[i] > SY - 1) { fy[i] += (SY + r - y[i]) * K - vy[i] * C; }
  if (y[i] < H - 0.4 && (d = x[i] - (W - r)) > 0 && d < 3) { fx[i] -= d * K + vx[i] * C; fy[i] -= vy[i] * C * 0.1; } else if (x[i] > W && y[i] < H + r && y[i] > H - 1) { fy[i] += (H + r - y[i]) * K - vy[i] * C; }
}
function judge(s) {
  const lv = s.level, W = lv.gap, H = lv.rise || 0; let home = 0;
  for (const r of s.rides) { const a = r.w[0], z = r.w[r.w.length - 1]; if (s.x[z] > W + 1.5 && s.y[z] > H - 0.5) { if (!r.home) { r.home = true; s.ev.push({ e: 'home', x: s.x[a], y: s.y[a], k: r.k }); } home++; } if (!r.lost && !r.home && (s.y[a] < Math.min(0, H, lv.start || 0) - 3.5 || s.y[z] < Math.min(0, H, lv.start || 0) - 3.5)) { r.lost = true; s.ev.push({ e: 'lost', x: s.x[a], y: s.y[a], k: r.k }); if (!s.over) end(s, false, 'fell'); } }
  if (lv.ship && !s.over) { const [x0, x1, top] = lv.ship; for (const b of s.bars) { if (b.dead) continue; if (cuts(s.x[b.a], s.y[b.a], s.x[b.b], s.y[b.b], x0 + 0.2, x1 - 0.2, top - 0.45)) { s.ev.push({ e: 'mast', x: (x0 + x1) / 2, y: top }); end(s, false, 'ship'); break; } } }
  if (s.over) return; if (home === s.rides.length) end(s, true, ''); else if (s.t > 75) end(s, false, 'stuck');
}
const end = (s, win, why) => { s.over = true; s.win = win; s.why = why; s.endT = s.t; s.ev.push({ e: 'end', win }); };
// Does this piece dip below `top` anywhere between x0 and x1?
export function cuts(ax, ay, bx, by, x0, x1, top) {
  if (ax > bx) { let q = ax; ax = bx; bx = q; q = ay; ay = by; by = q; } if (bx <= x0 || ax >= x1) return false; const at = x => (bx - ax < 1e-9 ? Math.min(ay, by) : ay + (by - ay) * (x - ax) / (bx - ax)); return Math.min(at(Math.max(ax, x0)), at(Math.min(bx, x1))) < top;
}
// Run to the end without a picture. Used by the tests and tools.
export function run(level, parts) { const s = createSim(level, parts); while (!s.over && s.frames < 5000) { s.ev.length = 0; step(s); } s.worst = Math.max(0, ...s.bars.filter(b => !b.stub).map(b => b.peak)); return s; }

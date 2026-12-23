// Builds triangles: boxes along a line, round bars, side profiles pushed out to a width
import { norm, cross, sub } from './math.js';
export const MATTE = 0, TIMBER = 1, STEEL = 2, ROCK = 3, GRASS = 4, PLANK = 5, GLASS = 6, LIGHT = 7, LEAF = 8, STONE = 9, PAINT = 10, DIRT = 11, FAR = 12;
export class Shape {
  constructor(n = 40000) { this.a = new Float32Array(n); this.n = 0; }
  clear() { this.n = 0; }
  v(p, n, c, m, u, w) { if (this.n + 12 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; } const a = this.a, i = this.n; a[i] = p[0]; a[i + 1] = p[1]; a[i + 2] = p[2]; a[i + 3] = n[0]; a[i + 4] = n[1]; a[i + 5] = n[2]; a[i + 6] = c[0]; a[i + 7] = c[1]; a[i + 8] = c[2]; a[i + 9] = m; a[i + 10] = u; a[i + 11] = w; this.n += 12; }
  tri(a, b, c, col, m) { const n = norm(cross(sub(b, a), sub(c, a))); this.v(a, n, col, m, 0, 0); this.v(b, n, col, m, 1, 0); this.v(c, n, col, m, 0, 1); }
  quad(a, b, c, d, col, m, uv = [0, 0, 1, 1], n) { n = n || norm(cross(sub(b, a), sub(d, a))); const [u0, v0, u1, v1] = uv; this.v(a, n, col, m, u0, v0); this.v(b, n, col, m, u1, v0); this.v(c, n, col, m, u1, v1); this.v(a, n, col, m, u0, v0); this.v(c, n, col, m, u1, v1); this.v(d, n, col, m, u0, v1); }
  // a box running from a to b; h is its height across the line, w its width
  beam(a, b, w, h, col, m, side) {
    const d = norm(sub(b, a)), s = side || (Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]), up = norm(cross(s, d)), sd = norm(cross(d, up)), L = Math.hypot(...sub(b, a)), o = (p, i, j) => [p[0] + up[0] * i * h / 2 + sd[0] * j * w / 2, p[1] + up[1] * i * h / 2 + sd[1] * j * w / 2, p[2] + up[2] * i * h / 2 + sd[2] * j * w / 2], ng = v => [-v[0], -v[1], -v[2]], u0 = (a[0] + a[1] * 1.7) % 7;
    this.quad(o(a, 1, 1), o(b, 1, 1), o(b, 1, -1), o(a, 1, -1), col, m, [u0, 0, u0 + L, w], up); this.quad(o(a, -1, -1), o(b, -1, -1), o(b, -1, 1), o(a, -1, 1), col, m, [u0, 0, u0 + L, w], ng(up));
    this.quad(o(a, -1, 1), o(b, -1, 1), o(b, 1, 1), o(a, 1, 1), col, m, [u0, 0, u0 + L, h], sd); this.quad(o(a, 1, -1), o(b, 1, -1), o(b, -1, -1), o(a, -1, -1), col, m, [u0, 0, u0 + L, h], ng(sd));
    this.quad(o(a, -1, -1), o(a, -1, 1), o(a, 1, 1), o(a, 1, -1), col, m, [0, 0, w, h], ng(d)); this.quad(o(b, -1, 1), o(b, -1, -1), o(b, 1, -1), o(b, 1, 1), col, m, [0, 0, w, h], d);
  }
  box(x0, y0, z0, x1, y1, z1, col, m) { this.beam([x0, (y0 + y1) / 2, (z0 + z1) / 2], [x1, (y0 + y1) / 2, (z0 + z1) / 2], z1 - z0, y1 - y0, col, m, [0, 0, 1]); }
  // a round bar
  rod(a, b, r, col, m, k = 8, r2 = r, caps = false) {
    const d = norm(sub(b, a)), s = norm(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), t = cross(d, s), L = Math.hypot(...sub(b, a)), at = (p, q, i) => { const c = Math.cos(i / k * 6.2832), z = Math.sin(i / k * 6.2832), n = [s[0] * c + t[0] * z, s[1] * c + t[1] * z, s[2] * c + t[2] * z]; return [[p[0] + n[0] * q, p[1] + n[1] * q, p[2] + n[2] * q], n]; };
    for (let i = 0; i < k; i++) { const [p, n] = at(a, r, i), [q, o] = at(a, r, i + 1), [P] = at(b, r2, i), [Q] = at(b, r2, i + 1); this.v(p, n, col, m, 0, i / k); this.v(P, n, col, m, L, i / k); this.v(Q, o, col, m, L, (i + 1) / k); this.v(p, n, col, m, 0, i / k); this.v(Q, o, col, m, L, (i + 1) / k); this.v(q, o, col, m, 0, (i + 1) / k); if (caps) { const e = [-d[0], -d[1], -d[2]]; this.v(a, e, col, m, 0, 0); this.v(p, e, col, m, 0, 0); this.v(q, e, col, m, 0, 0); this.v(b, d, col, m, 0, 0); this.v(P, d, col, m, 0, 0); this.v(Q, d, col, m, 0, 0); } }
  }
  // a side outline [x,y] pushed out to width w with bevelled edges, carried by a turn and a shift
  extrude(pts, w, bev, col, m, T) {
    const n = pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / n, cy = pts.reduce((s, p) => s + p[1], 0) / n, area = pts.reduce((s, p, i) => { const q = pts[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), P = area < 0 ? pts.slice().reverse() : pts, inn = P.map(([x, y]) => { const l = Math.hypot(x - cx, y - cy) || 1, k = Math.max(0, 1 - bev / l); return [cx + (x - cx) * k, cy + (y - cy) * k]; }), g = (q, z) => T.p(q[0], q[1], z), dn = v => T.d(...v);
    for (const s of [1, -1]) { const z = s * w / 2, zb = s * (w / 2 - bev), f = dn([0, 0, s]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.v(g([cx, cy], z), f, col, m, 0, 0); this.v(g(inn[i], z), f, col, m, 0, 0); this.v(g(inn[j], z), f, col, m, 0, 0); const e = norm([P[j][1] - P[i][1], -(P[j][0] - P[i][0]), 0]), b = dn(norm([e[0], e[1], s])); this.quad(g(inn[i], z), g(inn[j], z), g(P[j], zb), g(P[i], zb), col, m, undefined, b); } }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, z = w / 2 - bev, e = dn(norm([P[j][1] - P[i][1], -(P[j][0] - P[i][0]), 0])); this.quad(g(P[i], z), g(P[j], z), g(P[j], -z), g(P[i], -z), col, m, undefined, e); }
  }
  done() { return this.a.slice(0, this.n); }
}
// Turn by an angle (as a unit direction) and move: for vehicles
export const turn = (x, y, ux, uy, z0 = 0) => ({ p: (a, b, z) => [x + a * ux - b * uy, y + a * uy + b * ux, z + z0], d: (a, b, z) => [a * ux - b * uy, a * uy + b * ux, z] });

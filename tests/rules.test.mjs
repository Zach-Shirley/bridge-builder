import test from 'node:test'; import assert from 'node:assert';
import { LEVELS } from '../src/rules/levels.js'; import { run, createSim, step } from '../src/rules/sim.js'; import { cost, allowed, open, stroke, add, stars, flip, len, loose } from '../src/rules/design.js'; import { MAT } from '../src/rules/materials.js'; import { swung, freedom } from '../src/rules/why.js'; import { sloppy } from '../src/rules/sloppy.js';
const by = id => LEVELS.find(l => l.id === id);
for (const l of LEVELS) test(`${l.name}: the stored bridge holds, and so do clumsy copies, inside the budget`, () => {
  const p = l.sol(); for (const q of p) { assert.ok(allowed(l, q) && open(l, q[1], q[2]) && open(l, q[3], q[4]), 'not allowed: ' + q); assert.ok(l.use.includes(q[0]) && len(q) <= MAT[q[0]].max + 1e-9, 'not available: ' + q); }
  const s = run(l, p); assert.ok(s.win && !s.broken, JSON.stringify(s.first)); assert.equal(stars(l, cost(p)), 3);
  for (const seed of [1, 2, 3]) { const c = sloppy(l, p, seed), r = run(l, c.parts); assert.ok(r.win && !r.broken, `clumsy ${seed} (${c.moved} moved): ${r.why} ${JSON.stringify(r.first)} ${r.first && c.parts[r.first.id]}`); assert.ok(cost(c.parts) <= l.budget); }
});
test('the same bridge gives exactly the same result', () => { for (const id of ['stays', 'storm']) { const l = by(id), a = run(l, l.sol()), b = run(l, l.sol()); assert.deepEqual(a.x, b.x); assert.deepEqual(a.bars.map(q => q.peak), b.bars.map(q => q.peak)); } const l = by('arch'), p = l.sol().slice(0, 9), a = run(l, p), b = run(l, p); assert.deepEqual(a.first, b.first); assert.ok(!a.win); assert.deepEqual(a.y, b.y); });
test('road alone never crosses', () => { for (const l of LEVELS) { const s = run(l, l.sol().filter(p => p[0] === 'road')); assert.ok(!s.win, l.id); } });
test('an empty design loses the first vehicle', () => { const s = run(LEVELS[0], []); assert.equal(s.why, 'fell'); });
test('statics: a symmetric king post carries what a hand calculation says', () => {
  // 10 t of extra weight hung on the middle joint: each 45° strut takes W / (2 sin 45°)
  const l = { gap: 8, deep: 8, anchors: [[0, 0], [8, 0], [0, -4], [8, -4]], traffic: [] }, s = createSim(l, [['steel', 0, -4, 4, 0], ['steel', 8, -4, 4, 0]]), j = 4; s.m[j] += 10; for (let i = 0; i < 400; i++) { s.over = false; step(s); } const want = s.m[j] * 9.81 / (2 * Math.SQRT1_2); assert.ok(Math.abs(-s.bars[0].S - want) / want < 0.03, `${-s.bars[0].S} vs ${want}`);
});
test('strokes: long ones split, joints on the way are joined, cable stays whole', () => {
  const l = LEVELS[1]; assert.equal(stroke(l, [], 'road', 0, 0, 12, 0).length, 3); assert.equal(stroke(l, [['timber', 2, 4, 6, 0]], 'timber', 4, 0, 8, 0).length, 2); assert.equal(stroke(by('stays'), [], 'cable', 0, 10, 12, 0).length, 1); assert.equal(stroke(l, [], 'timber', 0, 0, -3, -3), null);
  assert.equal(add([['road', 0, 0, 4, 0]], [['timber', 4, 0, 0, 0]]).length, 1); assert.deepEqual(flip(l, ['timber', 0, 0, 2, 4]), ['timber', 12, 0, 10, 4]);
});
test('a mast stops anything built in its way', () => { const l = by('ship'); assert.ok(!allowed(l, ['timber', 10, 0, 14, 0])); assert.ok(allowed(l, ['timber', 12, 3, 16, 3])); });

test('the gale beats plain cables, but not a road that is held down', () => { const l = by('storm'), road = [], c = (y, xs) => xs.flatMap(x => [['cable', 0, y, x, 0], ['cable', 28, y, 28 - x, 0]]); for (let x = 0; x < 28; x += 4) road.push(['road', x, 0, x + 4, 0]); const fan = [...road, ...c(10, [4, 8, 12])]; assert.ok(!run(l, fan).win); assert.ok(run(l, [...fan, ...c(-6, [4, 8, 12])]).win); });
test('loose joints are found, braced ones are not', () => { const l = by('stream'); assert.deepEqual(loose(l, [['road', 0, 0, 4, 0], ['road', 4, 0, 8, 0]]), [[4, 0]]); assert.equal(loose(l, l.sol()).length, 0); for (const q of LEVELS) assert.equal(loose(q, q.sol()).length, 0, q.id); });

test('the stored bridges have no free joints', () => { for (const l of LEVELS) assert.ok(freedom(l, l.sol()).free.every(v => v < 1e-6), l.id); });
test('a failure names the joint that swung, not only the piece that snapped last', () => {
  const draw = (l, ...s) => { let p = []; for (const [k, ...c] of s) { const a = stroke(l, p, k, ...c); p = add(p, a); if (k !== 'road') p = add(p, a.map(q => flip(l, q))); } return p; };
  const blame = (l, p) => { const s = createSim(l, p); while (!s.over && !s.first) step(s); assert.ok(!s.win); const w = swung(l, p, s.x, s.y); return w && [w.kind, Math.min(w.x, l.gap - w.x), w.y].join(); };
  const [a, b, c] = LEVELS, deck = l => ['road', 0, 0, l.gap, 0];
  assert.equal(blame(a, draw(a, deck(a))), 'road,4,0');
  assert.equal(blame(b, draw(b, deck(b), ['timber', 0, 0, 6, 4], ['timber', 6, 4, 4, 0])), 'beam,3,2');
  assert.equal(blame(b, draw(b, deck(b), ['timber', 0, 0, 4, 4], ['timber', 4, 4, 8, 4], ['timber', 4, 0, 4, 4])), 'frame,4,4');
  assert.equal(blame(c, draw(c, deck(c), ['timber', 0, -6, 8, 0], ['timber', 4, -3, 4, 0])), 'frame,4,-3');
  assert.equal(blame(LEVELS[4], by('steel').sol().map(p => (p[0] === 'steel' ? ['timber', ...p.slice(1)] : p))), null, 'a braced bridge that is too weak still blames the piece that broke');
});

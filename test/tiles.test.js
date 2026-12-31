import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readTile, tilesFor, toLonLat } from '../js/tiles.js';
import { View } from '../js/map.js';

// A tile written by hand: a road from (0,0) to (0.5,0.25) and a square lake.
const v = n => { const o = []; do { o.push(n % 128 | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return o; };
const bytes = (n, b) => [...v(n * 8 + 2), ...v(b.length), ...b], integer = (n, x) => [...v(n * 8), ...v(x)], text = s => [...new TextEncoder().encode(s)], z = n => n < 0 ? -n * 2 - 1 : n * 2;
const feature = (type, tags, g) => bytes(2, [...bytes(2, tags), ...integer(3, type), ...bytes(4, g.flatMap(v))]);
const layer = (name, value, f) => bytes(3, [...integer(15, 2), ...bytes(1, text(name)), ...f, ...bytes(3, text('class')), ...bytes(4, bytes(1, text(value))), ...integer(5, 4096)]);
const T = new Uint8Array([...layer('transportation', 'primary', feature(2, [0, 0], [9, 0, 0, 10, z(2048), z(1024)])), ...layer('water', 'lake', feature(3, [0, 0], [9, z(100), z(100), 26, z(50), 0, 0, z(50), z(-50), 0, 15])), ...layer('poi', 'shop', feature(1, [0, 0], [9, 2, 2]))]);

test('reads roads and lakes, and skips what is not needed', () => {
  const o = readTile(T);
  assert.deepEqual(Object.keys(o), ['transportation', 'water']);
  assert.deepEqual(o.transportation[0], { type: 2, kind: 'primary', brunnel: '', parts: [[[0, 0], [.5, .25]]] });
  assert.equal(o.water[0].parts[0].length, 5); assert.deepEqual(o.water[0].parts[0][0], o.water[0].parts[0][4]);
});
test('few tiles, and they cover the whole view', () => {
  for (const m of [2, 6, 20, 90, 400]) { const w = new View(12.3, 45.4, m), t = tilesFor(w); assert.ok(t.length <= 20, `${m}: ${t.length}`);
    const [a, b] = w.ll(0, 0), [c, d] = w.ll(w.w, w.h), p = t.map(q => [toLonLat(q, [0, 0]), toLonLat(q, [1, 1])]); assert.ok(Math.min(...p.map(q => q[0][0])) <= a && Math.max(...p.map(q => q[1][0])) >= c && Math.max(...p.map(q => q[0][1])) >= b && Math.min(...p.map(q => q[1][1])) <= d); }
});
